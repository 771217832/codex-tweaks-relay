const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),{PNG}=require('pngjs');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'), out=path.join(root,'output','visual');
fs.mkdirSync(out,{recursive:true});
const scenarios=[['light',1920,1080],['dark',1920,1080],['split',1390,900]];
const errors=[],results=[];
const save=(file,bytes)=>fs.writeFileSync(path.join(out,file),bytes);
const url=file=>pathToFileURL(path.join(root,file)).href;
// Compare the painted glyphs, including the placeholder and the first of
// multiple lines. A prompt can exist and still be a full inset too high.
async function checkPrompt(page,check,name){
 const sample=page.locator('#prompt-sample');
 await page.evaluate(()=>{
   const box=document.createElement('div');
   box.id='prompt-sample';box.setAttribute('data-composer-body','');
   box.style.cssText='position:fixed;left:80px;bottom:160px;width:460px;z-index:90;--composer-editor-line-height:26px';
   box.innerHTML=`<style>
     #prompt-sample [data-composer-input-layout]{line-height:26px;margin:0 12px}
     #prompt-sample [data-composer-input-layout=multiline]{padding-block:16px 8px}
     #prompt-sample [data-composer-input-layout=single-line]{display:flex;height:44px}
     #prompt-sample [data-composer-input-layout=single-line]>div{padding-block:9px}
     #prompt-sample p{margin:0}
     #prompt-sample [data-placeholder]::before{content:attr(data-placeholder);float:left;height:0}
   </style>
   <div data-composer-input-layout="multiline"><div class="ProseMirror" contenteditable="true"><p data-placeholder="和 Codex 一起工作"><br></p></div></div>
   <div data-composer-input-layout="single-line"><div><div class="ProseMirror" contenteditable="true"><p>输入中文和 English</p></div></div></div>
   <div data-composer-input-layout="multiline"><div class="ProseMirror" contenteditable="true"><p>首行文字与提示符对齐</p><p>第二行从正文开始</p></div></div>`;
   document.querySelector('main').append(box);
 });
 try{
   const bytes=await sample.screenshot();
   if(name==='light')save('prompt.png',bytes);
   const {data,width}=PNG.sync.read(bytes);
   const rows=await sample.evaluate(box=>Array.from(box.querySelectorAll('[data-composer-input-layout]'),el=>{
     const y=n=>n.getBoundingClientRect().top-box.getBoundingClientRect().top;
     return [Math.round(y(el)),Math.round(y(el.querySelector('p')))+26];
   }));
   for(const [top,end] of rows){
     const prompt=[],text=[];
     for(let y=top;y<end;y++)for(let x=12;x<310;x++){
       const i=(y*width+x)*4;
       if(x<44&&data[i+1]>175)prompt.push(y);
       if(x>=46&&data[i]>130&&data[i+2]>65)text.push(y);
     }
     const center=a=>(a[0]+a.at(-1))/2;
     const delta=center(prompt)-center(text);
     check(Math.abs(delta)<=2,'提示符与文字垂直偏差 '+delta+' px，行起点 '+top);
   }
 }finally{await sample.evaluate(el=>el.remove())}
}
async function render(browser,scenario,input,record){
 const [name,width,height]=scenario,split=name==='split';
 const page=await browser.newPage({viewport:{width,height},colorScheme:name==='dark'?'dark':'light',deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(name+': '+e.message));
 await page.route(/^https?:/,route=>route.abort());
 await page.goto(url(input));
 if(record&&process.argv[2]==='--host-css'){
   const css=fs.readFileSync(path.join(root,'output','host-bundle.css'),'utf8');
   await page.evaluate(text=>{
     const node=[...document.querySelectorAll('style')].find(s=>s.textContent.includes('.ctr-relay .ctr-top'));
     if(!node)throw Error('Theme stylesheet not found');
     node.textContent=text;
   },css);
 }
 await page.evaluate(()=>document.fonts.ready);
 if(record){
   if(name==='light')await page.waitForSelector('canvas.ctr-ink-boot',{state:'visible',timeout:2000});
   await page.waitForSelector('.ctr-ink-boot',{state:'detached',timeout:5000});
 }
 // Measure the same settled layout after the one-shot reveal, including host CSS.
 await page.waitForFunction(()=>!document.querySelector('.ctr-relay[data-unlit]'),null,{timeout:4000});
 if(record&&name==='light'){
   const checks=await page.evaluate(()=>{
     const $=s=>document.querySelector(s),off=s=>getComputedStyle($(s)).opacity==='0';
     const editor=$('#composer textarea'),draft=editor.value;
     editor.value='未提交的草稿';
     const toolbar=document.createElement('div');
     toolbar.dataset.browserSidebarToolbar='true';
     toolbar.innerHTML='<div style="background:#303030;border-radius:30px"><input><button disabled>返回</button><button aria-pressed="true">批注</button></div>';
     document.body.append(toolbar);
     const well=toolbar.firstChild,style=getComputedStyle(well);
     const palette=style.backgroundColor==='rgb(44, 26, 7)'&&style.borderRadius==='2px'&&
       getComputedStyle(well.lastChild).backgroundColor==='rgb(80, 51, 17)'&&
       getComputedStyle(well.querySelector('button')).color==='rgb(182, 139, 66)';
     toolbar.remove();
     $('.ctr-config').click();
     $('.ctr-replay').click();
     const checks={
       palette,
       rails:off('[data-ct-relay-side]')&&getComputedStyle($('.ctr-foot')).borderTopColor==='rgba(0, 0, 0, 0)'&&
         getComputedStyle($('.ctr-stage'),'::before').backgroundColor==='rgb(28, 16, 6)',
       start:!off('.ctr-top')&&off('.ctr-brand')&&off('.ctr-main')&&off('#feed')&&off('#composer'),
       dialogClosed:!$('.ctr-options').matches(':popover-open')
     };
     $('#composer').setAttribute('data-codex-composer-request','true');
     checks.approval=!off('#composer')&&!off('#feed');
     $('#composer').removeAttribute('data-codex-composer-request');
     const send=$('#send'),label=send.getAttribute('aria-label');
     send.setAttribute('aria-label','停止');
     checks.stop=!off('#composer')&&!off('#send');
     send.setAttribute('aria-label',label);
     editor.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
     checks.interrupt=!$('.ctr-relay[data-unlit]')&&!off('#feed')&&!off('#composer')&&editor.value==='未提交的草稿';
     editor.value=draft;
     return checks;
   });
   for(const [key,ok] of Object.entries(checks))if(!ok)errors.push(name+' · 分层闪现 '+key);
   await page.locator('#composer textarea').fill('草稿保留');
   const row=await page.locator('.ctr-foot .ctr-swatch').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
   if(!await page.locator('.ctr-info button').evaluateAll(nodes=>nodes.length===5&&nodes.every(el=>
     el.textContent.trim()&&getComputedStyle(el).borderStyle==='none'&&
     getComputedStyle(el,'::before').content.startsWith('"["')&&getComputedStyle(el,'::after').content.startsWith('"]"')
   )))errors.push(name+' · 底栏按钮应使用方括号且无外框');
   save('footer-controls.png',await page.locator('.ctr-info').screenshot());
   if(row.length!==4||row.some((r,i)=>!r.width||r.y!==row[0].y||(i&&r.x<row[i-1].right)))errors.push(name+' · 底栏配色未并排显示');
   const editor=await page.locator('#composer textarea').elementHandle();
   const feed=await page.locator('#feed').elementHandle();
   const scrollTop=await feed.evaluate(el=>el.scrollTop);
   const effects=page.locator('.ctr-foot .ctr-effects');
   const effectsMatch=enabled=>effects.evaluate((button,enabled)=>{
     const style=s=>getComputedStyle(document.querySelector(s));
     return button.getAttribute('aria-pressed')===String(enabled)&&
       ['#send','[data-ct-relay-menu]'].every(s=>style(s).backgroundImage.includes('repeating-linear-gradient')===enabled)&&
       (style('.ctr-main').boxShadow!=='none')===enabled&&
       (style('.ctr-cap strong').textShadow!=='none')===enabled&&
       (style('#send').boxShadow!=='none')===enabled;
   },enabled);
   if(!await effectsMatch(true))errors.push(name+' · 辉光与扫描线默认状态');
   await effects.click({timeout:3000});
   if(!await effectsMatch(false))errors.push(name+' · 辉光与扫描线未同时关闭');
   await effects.press('Space');
   if(!await effectsMatch(true))errors.push(name+' · 键盘未重新开启辉光与扫描线');
   for(const [id,bg,signal] of [
     ['green','7, 23, 16','208, 255, 107'],['blue','6, 19, 38','87, 240, 223'],
     ['white','16, 18, 21','146, 245, 190'],['amber','28, 16, 6','121, 255, 85']
   ]){
     await page.locator('.ctr-foot .ctr-swatch[data-color='+id+']').click({timeout:3000});
     await page.waitForSelector('.ctr-relay[data-palette='+id+'][data-unlit~=input]',{state:'attached',timeout:2000});
     await page.waitForSelector('.ctr-relay[data-unlit]',{state:'detached',timeout:4000});
     const ok=await page.evaluate(({id,bg,signal,editor,feed,scrollTop})=>{
       const $=s=>document.querySelector(s),color=s=>getComputedStyle($(s)).backgroundColor;
       const badge=$('[data-ct-relay-reply=latest]');
       const ink={amber:'255, 181, 8',green:'238, 241, 245',blue:'133, 202, 255',white:'241, 245, 250'}[id];
       return badge&&getComputedStyle(badge,'::before').backgroundColor==='rgb('+ink+')'&&
         getComputedStyle(badge,'::after').color==='rgb('+ink+')'&&$('.ctr-swatch[aria-pressed=true]').dataset.color===id&&
         color('main')==='rgb('+bg+')'&&color('#send')==='rgb('+signal+')'&&
         localStorage.getItem('ct-relay.palette.v1')===id&&!$('.ctr-relay[data-unlit]')&&
         feed===$('#feed')&&feed.scrollTop===scrollTop&&
         editor===$('#composer textarea')&&editor.value==='草稿保留';
     },{id,bg,signal,editor,feed,scrollTop});
     if(!ok||!await effectsMatch(true))errors.push(name+' · 切换配色 '+id);
     if(id!=='amber')save('palette-'+id+'.png',await page.screenshot({animations:'disabled'}));
   }
   await page.keyboard.press('Escape');
   for(const [choice,lang,labels] of [['en','en','FILE EDIT VIEW HELP'],['zh','zh','文件 编辑 视图 帮助'],['auto','zh','文件 编辑 视图 帮助']]){
     await page.locator('.ctr-config').click({timeout:3000});
     await page.locator('.ctr-language select').selectOption(choice,{timeout:3000});
     await page.waitForSelector('.ctr-relay[lang='+lang+'] .ctr-foot:visible',{timeout:3000});
     const valid=await page.evaluate(({labels,editor,choice,lang})=>{
       const all=s=>[...document.querySelectorAll(s)];
       const text=s=>all(s).map(el=>el.textContent).join(' ');
       return text('.ctr-tab')===labels&&all('.ctr-relay').length===1&&
         text('.ctr-session strong')===(lang==='en'?'SESSION LOG':'会话记录')&&
         !/[\u4e00-\u9fff]/.test(lang==='en'?text('.ctr-top,.ctr-foot,.ctr-options,.ctr-nav'):'')&&
         all('.ctr-key,.ctr-swatch,.ctr-switch,.ctr-info,.ctr-tab,.ctr-nav .ctr-button').every(el=>el.scrollWidth<=el.clientWidth+2)&&
         localStorage.getItem('ct-relay.language.v1')===choice&&editor===document.querySelector('#composer textarea')&&editor.value==='草稿保留';
     },{labels,editor,choice,lang});
     if(!valid)errors.push(name+' · 界面语言 '+choice);
     if(choice!=='auto')save('language-'+lang+'.png',await page.screenshot({animations:'disabled'}));
   }
   await page.locator('#composer textarea').fill('');
   await page.locator('#composer textarea').blur();
 }
 await page.addStyleTag({content:'#window time{visibility:hidden}*{animation:none!important;transition:none!important}'+
   (split?'#feed,#composer{width:550px;max-width:95%}.controls .model span{display:none}':'')});
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
 await settle();
 const measure=()=>page.evaluate(()=>{
   const $=s=>document.querySelector(s),pos=e=>e.getBoundingClientRect(),style=(e,p)=>getComputedStyle(e,p);
   const msg=e=>({badge:style(e,'::before').content,placement:style(e,'::before').position,arrow:style(e,'::after').display==='none'?'':style(e,'::after').content,
     indent:parseFloat(style(e).paddingLeft),font:parseFloat(style(e).fontSize),line:parseFloat(style(e).lineHeight),fill:style(e).backgroundColor});
   const lum=rgb=>rgb.match(/\d+/g).slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
   const ratio=(e,bg)=>{const a=lum(style(e).color),b=lum(style(bg).backgroundColor);return +((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)};
   const side=$('.ctr-side'),main=$('.ctr-main'),top=$('.ctr-top');
   const send=pos($('#send')),left=pos(side),right=pos(main);
   const posts=[...document.querySelectorAll('#feed > article')];
   const replyGaps=posts.slice(1).map((el,i)=>pos(el).top-pos(posts[i]).bottom);
   return {user:msg($('#feed article')),assistant:msg($('#feed article:nth-child(2)')),replyGaps,
     titleContrast:ratio($('#projects .thread:not([aria-current]) span'),$('aside')),
     selectedContrast:ratio($('#projects .thread[aria-current] span')||$('#pins [aria-current] span'),$('#projects .thread[aria-current]')||$('#pins [aria-current]')),
     bodyContrast:ratio($('#feed article:nth-child(2)'),$('main')),
     header:pos(top).height,inset:left.left,border:parseFloat(style(side).borderLeftWidth),gap:right.left-left.right,
     overflow:$('#feed').scrollWidth>$('#feed').clientWidth+1,
     sendReachable:$('#send').contains(document.elementFromPoint(send.left+send.width/2,send.top+send.height/2)),
     clearance:pos($('.ctr-foot')).top-pos($('#composer')).bottom};
 });
 const preview=await measure();
 // Change host attributes only. No private data or live Codex connection.
 await page.evaluate(()=>{
   for(const el of document.querySelectorAll('#feed article')){
     const user=el.dataset.messageAuthorRole==='user';delete el.dataset.messageAuthorRole;
     if(user){el.dataset.userMessageBubble='true';el.dataset.userMessageHasPrompt='true'}
     else el.dataset.turnResponse='answer';
   }
   for(const row of document.querySelectorAll('#nav .thread')){
     row.dataset.appActionSidebarThreadRow='';row.dataset.appActionSidebarThreadActive=String(row.hasAttribute('aria-current'));
     row.querySelector('span').dataset.threadTitle='';
   }
 });
 await page.addStyleTag({content:'[data-thread-title]{color:light-dark(#171717,#fff)}[data-user-message-bubble]{background:light-dark(#e7f1ff,#222);border-radius:22px;max-width:70%}'});
 await settle();
 const actual=await measure();
 const png=await page.screenshot({animations:'disabled'});
 save(name+(record?'':'-before')+'.png',png);
 if(record){
   const check=(v,m)=>{if(!v)errors.push(name+' · '+m)};
   for(const [key,badge,arrow] of [['user','用户','>>'],['assistant','助手','<<']]){
     const a=actual[key];
     check(JSON.stringify(a)===JSON.stringify(preview[key]),key+' 两种消息结构不一致');
     check(a.badge==='"'+badge+'"',key+' 角色缺失');
     check(split?a.placement==='static'&&a.indent===0&&!a.arrow:a.placement==='absolute'&&a.indent===134&&a.arrow==='"'+arrow+'"',key+' 标签定位');
     check(Math.abs(a.font-(split?16:19.78))<.4&&Math.abs(a.line/a.font-1.6)<.04,key+' 字号或行高');
   }
   check(actual.user.fill==='rgba(0, 0, 0, 0)','残余气泡');
   for(const sample of [preview,actual]){
     check(sample.replyGaps.length>1&&sample.replyGaps.every(g=>Math.abs(g-4)<.5),'对话间距偏离 4px '+sample.replyGaps);
   }
   if(name==='light'){
     const box=await page.locator('#feed').boundingBox();
     const next=await page.locator('#feed > article').nth(4).boundingBox();
     save('conversation-spacing.png',await page.screenshot({clip:{...box,height:Math.min(next.y-box.y+3,box.height)}}));
   }
   await page.locator('.ctr-info span:first-child').hover();
   const reading=await page.locator('.ctr-info span:first-child').getAttribute('title');
   check(reading.includes('用户 · ')&&reading.includes('助手 · ')&&!reading.includes('缺少标签'),'诊断信息');
   check(Math.min(actual.titleContrast,actual.bodyContrast,actual.selectedContrast)>=4.5,'文字对比度');
   check(!actual.overflow&&actual.clearance>0&&actual.sendReachable,'溢出或发送按钮遮挡');
   const composerStyle=await page.evaluate(()=>{
     const form=document.querySelector('#composer'),row=form.querySelector('.controls');
     const editor=form.querySelector('[data-composer-input-layout]'),key=form.querySelector('#send');
     const a=form.getBoundingClientRect(),b=row.getBoundingClientRect();
     const state=()=>[getComputedStyle(key).backgroundColor,getComputedStyle(key,'::before').content];
     const send=state(),label=key.getAttribute('aria-label');
     key.setAttribute('aria-label','停止');const stop=state();
     key.setAttribute('aria-label',label);
     return {send,stop,prompt:getComputedStyle(editor,'::before').content,
       aligned:a.left===b.left&&a.right===b.right&&getComputedStyle(row).boxShadow!=='none',
       fits:form.scrollWidth<=form.clientWidth+1&&row.scrollWidth<=row.clientWidth+1};
   });
   check(await page.locator('#send').count()===1,'发送键重复');
   check(composerStyle.aligned&&composerStyle.fits&&composerStyle.prompt==='">:"','输入框分隔线、提示符或工具栏溢出');
   check(composerStyle.send[0]==='rgb(121, 255, 85)'&&composerStyle.send[1]===(split?'none':'"发送"'),'发送键尺寸或标签');
   check(composerStyle.stop[0]!==composerStyle.send[0]&&composerStyle.stop[1]==='none','停止操作误用发送样式');
   const focused=await page.evaluate(()=>{
     const form=document.querySelector('#composer'),input=form.querySelector('textarea');
     const feed=document.querySelector('#feed');
     input.focus({preventScroll:true});
     const css=getComputedStyle(input),surface=getComputedStyle(form);
     const result=document.activeElement===input&&css.outlineStyle==='none'&&css.boxShadow==='none'&&
       css.caretColor==='rgb(121, 255, 85)'&&css.caretShape==='block'&&css.caretAnimation==='auto'&&
       surface.backgroundColor===getComputedStyle(feed).backgroundColor&&surface.outlineStyle==='none';
     input.blur();
     return result;
   });
   check(focused,'输入焦点描边、方块光标或背景色不一致');
   await checkPrompt(page,check,name);
   if(name==='light'){
     const footer=await page.evaluate(()=>{
       const box=document.createElement('div');
       box.className='footer-probe';box.setAttribute('data-thread-scroll-footer','true');
       box.innerHTML=`<style>
         .footer-probe:before,.fade-probe{content:"";background:linear-gradient(transparent, black)}
         .ComposerSurface-probe{outline:2px solid red;box-shadow:0 0 3px black}
         .ProseMirror:focus{outline:1px solid orange}
       </style><div data-thread-footer-background><div class="fade-probe"></div></div>
       <div data-thread-composer-backdrop><div data-codex-composer-root data-composer-surface-variant="default">
         <div class="ComposerSurface-probe"></div><div data-composer-body><div data-composer-input-layout="multiline">
         <div class="ProseMirror" contenteditable="true">示例</div></div></div>
       </div></div>`;
       document.querySelector('main').append(box);
       try{
         const el=box.querySelector('.ProseMirror');el.focus({preventScroll:true});
         const edit=getComputedStyle(el),surface=getComputedStyle(box.querySelector('.ComposerSurface-probe'));
         return edit.caretShape==='block'&&edit.outlineStyle==='none'&&surface.outlineStyle==='none'&&
           surface.boxShadow==='none'&&getComputedStyle(box,'::before').backgroundImage==='none'&&
           getComputedStyle(box.querySelector('.fade-probe')).backgroundImage==='none';
       }finally{box.remove()}
     });
     check(footer,'富文本编辑器焦点框或底部渐隐仍可见');
   }
   if(!split)check(actual.header===65&&actual.border===3&&actual.gap===8&&actual.inset===23,'框线或顶栏尺寸');
   const tab=id=>page.locator('.ctr-tab[data-menu-index="'+id+'"]');
   const menuItem=id=>page.locator('.ctr-dropdown [data-command="'+id+'"]');
   const popup=page.locator('.ctr-dropdown');
   const fourTabs=async()=>(await page.locator('.ctr-tab:visible strong').allTextContents()).join(' ')==='文件 编辑 视图 帮助';
   const switchMenus=async()=>{
     await page.locator('.ctr-config').click({timeout:2500});
     await page.locator('.ctr-options input[name=menus]').click({timeout:2500});
     await page.keyboard.press('Escape');await settle();
   };
   check(await fourTabs()&&await page.locator('#window [role=menuitem]:visible').count()===0,'独立菜单名称、顺序或原生菜单重复');
   await tab(0).click({timeout:2200});await settle();
   check(await popup.isVisible()&&await menuItem('new').isEnabled()&&await menuItem('openProject').isDisabled(),'文件菜单入口识别');
   await page.keyboard.press('ArrowRight');await settle();
   check(await tab(1).getAttribute('aria-expanded')==='true','键盘切换菜单');
   await page.keyboard.press('Escape');
   check(await popup.isHidden()&&await tab(1).evaluate(el=>el===document.activeElement),'Escape 恢复焦点');
   await tab(2).click({timeout:2200});
   await menuItem('footer').click({timeout:2200});await settle();
   check(await page.locator('.ctr-foot').isHidden(),'视图菜单未关闭快捷键栏');
   await tab(2).click();await menuItem('footer').click();await settle();
   await page.locator('#commands').evaluate(el=>el.disabled=true);await settle();
   await page.locator('.ctr-top [data-action=commands]').click({timeout:2200});
   await menuItem('model').click({timeout:2200});await settle();
   check(await page.locator('dialog').isVisible(),'本地命令列表未转发模型选择');
   await page.locator('#close').click();
   await page.locator('#commands').evaluate(el=>el.disabled=false);await settle();
   await tab(3).click();await menuItem('keys').click();
   check(await page.locator('.ctr-ref').count()===9,'帮助菜单键位表');
   await page.keyboard.press('Escape');
   await page.locator('textarea').fill('保留中文草稿');
   await tab(1).click();await menuItem('selectAll').click({timeout:2200});
   check(await page.locator('textarea').evaluate(el=>el===document.activeElement&&el.selectionStart===0&&el.selectionEnd===el.value.length),'编辑菜单选区');
   await page.evaluate(()=>{
     Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>{throw new Error('denied')}}});
   });
   await tab(1).click();await menuItem('paste').click({timeout:2200});
   check((await page.locator('.ctr-feedback').textContent()).includes('Ctrl+V')&&await page.locator('textarea').inputValue()==='保留中文草稿','粘贴被拒时未提示或草稿丢失');
   await page.evaluate(()=>{
     navigator.clipboard.readText=async()=>'测试';
     document.querySelector('textarea').setSelectionRange(2,4);
   });
   await tab(1).click();await menuItem('paste').click({timeout:2200});
   check(await page.locator('textarea').inputValue()==='保留测试草稿','粘贴没有替换选区');
   await tab(1).click();await menuItem('undo').click({timeout:2200});
   check(await page.locator('textarea').inputValue()==='保留中文草稿','撤销粘贴');
   await page.evaluate(()=>delete navigator.clipboard);
   await page.locator('textarea').fill('');
   check(await page.locator('.ctr-nav button[data-action]:visible').count()===5&&await page.locator('#pins').isHidden(),'侧栏导航或置顶隐藏');
   await page.locator('.ctr-pins').click();await settle();
   check(await page.locator('#pins').isVisible(),'置顶会话恢复');
   await page.locator('.ctr-pins').click();await settle();
   check(await page.locator('#pins').isHidden(),'置顶收起');
   // Stand-in host signals only. Never inject the examples into the renderer.
   await page.evaluate(()=>{
     const names=['正在处理','待审批','Completed','已完成','Queued','Task failed','Working','Paused','Done','等待输入'];
     const rows=document.querySelectorAll('#projects .thread');
     names.forEach((name,i)=>{
       const mark=document.createElement('span');
       mark.setAttribute('data-sidebar-indicator','');mark.setAttribute('aria-label',name);
       if(i===1)mark.setAttribute('aria-valuetext','已完成 2/4 项任务');
       if(i===6)mark.setAttribute('aria-valuetext','1 of 4 steps completed');
       rows[i].append(mark);
     });
     const area=document.createElement('div');
     area.setAttribute('data-thread-summary-card-host','');area.id='progress-probe';
     area.style.cssText='position:fixed;left:-2000px;top:0;width:300px';
     area.innerHTML='<ol>'+['拆分网格图层','补齐缺失日期','统一柱子颜色','检查日期刻度','验证三套主题'].map((s,i)=>
       '<li><span class="sr-only">'+(i<3?'Done':i===3?'In progress':'Pending')+'</span>'+s+'</li>').join('')+'</ol>';
     document.querySelector('main').append(area);
   });
   await settle();
   const marks=page.locator('.ctr-thread .ctr-progress'),tip=page.locator('.ctr-task-tip');
   check(await marks.evaluateAll(els=>els.slice(0,10).map(e=>e.dataset.status).join(',')==='run,ask,done,done,queue,fail,run,pause,done,ask'),'会话状态或中英文识别错误');
   check(await marks.first().locator('.ctr-count').textContent()==='3/5'&&await marks.nth(1).locator('.ctr-count').textContent()==='2/4','步骤数或等待审批的进度');
   check(await marks.last().getAttribute('data-status')==='unknown','缺失状态被误判');
   check(await page.locator('.ctr-thread').evaluateAll(rows=>rows.every(el=>el.scrollWidth<=el.clientWidth+1)),'会话状态列溢出');
   await marks.first().hover({timeout:2500});
   check(await tip.isVisible()&&await tip.locator('.ctr-step').count()===5&&(await tip.innerText()).includes('检查日期刻度'),'缺少悬停步骤');
   if(name==='light'){
     const r=await page.locator('.ctr-directory').boundingBox();
     save('thread-progress.png',await page.screenshot({clip:{x:r.x-3,y:r.y,width:r.width+400,height:r.height+3}}));
   }
   const originalMark=await marks.first().elementHandle();
   await page.locator('#progress-probe li .sr-only').nth(3).evaluate(el=>el.firstChild.data='已完成');await settle();
   check(await originalMark.evaluate(el=>el.isConnected&&el.textContent.includes('4/5'))&&await tip.isVisible()&&(await tip.innerText()).includes('4 / 5'),'更新进度时行或浮层失效');
   await page.evaluate(()=>{
     const request=document.createElement('div');request.setAttribute('data-codex-composer-request','true');
     request.id='request-probe';document.querySelector('#composer').append(request);
   });await settle();
   check(await marks.first().getAttribute('data-status')==='ask'&&await marks.nth(6).getAttribute('data-status')==='run','审批状态未优先显示或影响其他会话');
   await page.evaluate(()=>{
     document.querySelector('#request-probe').remove();
     document.querySelector('#feed').dataset.conversationId='different-thread';
   });await settle();
   check(await marks.first().locator('.ctr-count').count()===0,'切换会话时错误沿用其他会话的清单');
   await page.evaluate(()=>{
     delete document.querySelector('#feed').dataset.conversationId;
     document.querySelector('#progress-probe ol').insertAdjacentHTML('beforeend','<li><span class="sr-only">Pending</span>检查窄窗口</li>'.repeat(40));
   });await settle();
   check(await tip.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight&&el.getBoundingClientRect().top>=0)&&
     await marks.first().locator('.ctr-count').textContent()==='4/45','长清单溢出或进度统计错误');
   await page.keyboard.press('Escape');
   check(await tip.isHidden(),'Esc 未关闭进度浮层');
   await page.locator('#progress-probe ol').evaluate(el=>Array.from(el.children).slice(5).forEach(n=>n.remove()));
   await settle();
   // Change the active conversation and replace sidebar nodes, as when
   // React recycles the virtual list. No cached task may follow the title.
   await page.evaluate(()=>{
     const rows=document.querySelectorAll('#projects .thread');
     rows[0].removeAttribute('aria-current');rows[2].setAttribute('aria-current','page');
     rows[0].dataset.appActionSidebarThreadActive='false';rows[2].dataset.appActionSidebarThreadActive='true';
     document.querySelector('#feed').dataset.conversationId=rows[2].dataset.threadId;
     document.querySelector('#progress-probe').hidden=true;
     rows[0].replaceWith(rows[0].cloneNode(true));
   });await settle();
   const previous=page.locator('#projects .thread').first();
   const background=previous.locator('[data-sidebar-indicator]');
   check(await marks.first().locator('.ctr-previous').count()===1&&await marks.first().locator('.ctr-count').textContent()==='4/5'&&
     await marks.nth(2).locator('.ctr-count').count()===0,'后台会话的步骤未保留或串到当前会话');
   await background.evaluate(n=>n.removeAttribute('aria-label'));await settle();
   check(await marks.first().getAttribute('data-previous')!==null,'缓存被显示为实时状态');
   await marks.first().hover({timeout:2500});
   check((await tip.innerText()).includes('上次记录')&&await tip.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'缓存步骤浮层错误');
   if(name==='light'){
     const r=await page.locator('.ctr-directory').boundingBox();
     save('cached-progress.png',await page.screenshot({clip:{x:r.x-3,y:r.y,width:r.width+400,height:400}}));
   }
   await page.mouse.move(0,0);
   await previous.evaluate(n=>n.dataset.appActionSidebarThreadHostId='another-host');await settle();
   check(await marks.first().getAttribute('data-status')==='unknown','同 ID 跨主机混用');
   await previous.evaluate(n=>delete n.dataset.appActionSidebarThreadHostId);await settle();
   await background.evaluate(n=>n.setAttribute('aria-label','Needs approval'));await settle();
   check(await marks.first().getAttribute('data-status')==='ask'&&await marks.first().locator('.ctr-count,.ctr-previous').count()===0,'后台审批未覆盖旧进度');
   await background.evaluate(n=>n.setAttribute('aria-label','Done'));await settle();
   check(await marks.first().getAttribute('data-status')==='done','后台完成状态未刷新');
   await page.evaluate(()=>{
     const rows=document.querySelectorAll('#projects .thread');
     rows[0].setAttribute('aria-current','page');rows[2].removeAttribute('aria-current');
     rows[0].dataset.appActionSidebarThreadActive='true';rows[2].dataset.appActionSidebarThreadActive='false';
     delete document.querySelector('#feed').dataset.conversationId;
   });
   await page.evaluate(()=>{
     document.querySelector('#progress-probe').remove();
     document.querySelectorAll('#projects [data-sidebar-indicator]').forEach(n=>n.remove());
   });await settle();
   check(await marks.first().locator('.ctr-count').count()===0&&await marks.nth(1).getAttribute('data-status')==='unknown','步骤清单卸载后留下上次任务');
   await page.locator('#send').evaluate(el=>el.setAttribute('aria-label','停止'));await settle();
   check(await marks.first().getAttribute('data-status')==='run','运行中的当前会话未识别');
   await page.locator('#send').evaluate(el=>el.setAttribute('aria-label','发送'));await settle();
   check(await marks.first().getAttribute('data-status')==='done','最终回复未更新当前会话状态');
   await page.locator('#projects .thread').nth(1).evaluate(el=>{
     el.querySelector('span').setAttribute('data-thread-title','');
     el.querySelector('span').setAttribute('aria-label','已完成');
     el.setAttribute('data-sidebar-indicator','unread');
   });await settle();
   check(await marks.nth(1).getAttribute('data-status')==='unknown','误用未读或会话标题作为完成状态');
   await page.mouse.move(0,0);
   if(name==='light'){
     check(await page.evaluate(async()=>{
       const spec=[['.ctr-brand strong','Relay Chakra'],['.ctr-cap strong','Relay Barlow'],['.ctr-nav .ctr-button strong','Relay Plex']];
       for(const [sel,family] of spec){
         const node=document.querySelector(sel),style=getComputedStyle(node);
         const faces=await document.fonts.load(style.fontWeight+' 18px "'+family+'"',node.textContent);
         if(!style.fontFamily.includes(family)||!faces.length||faces.some(f=>f.status!=='loaded'))return false;
       }
       return [...document.querySelectorAll('.ctr-key,.ctr-brand,.ctr-nav .ctr-button:not([hidden])')].every(el=>el.scrollWidth<=el.clientWidth+2);
     }),'A 版字体加载或标签宽度');
     const composer=await page.locator('#composer').elementHandle();
     await page.evaluate(()=>{
       const probe=document.createElement('button');
       probe.id='usage-test';probe.setAttribute('aria-label','用量');
       probe.style.cssText='position:fixed;bottom:120px;left:402px;width:28px;height:28px;z-index:50';
       document.querySelector('aside').append(probe);
     });
     check(await page.locator('#usage-test').evaluate(el=>{
       const r=el.getBoundingClientRect();
       return r.left===378&&r.width===28&&document.elementFromPoint(r.left+14,r.top+14)===el;
     }),'原生用量按钮内移与点击区域');
     check(await page.locator('#usage-test').evaluate(usage=>{
       const bar=document.createElement('div');
       bar.style.cssText='display:flex;position:fixed;bottom:120px;left:120px;gap:4px;z-index:50';
       const launcher=document.createElement('button');
       launcher.setAttribute('data-skydive-launcher','true');
       launcher.innerHTML='<svg data-no-autosize width="100%" height="100%" style="scale:.666667" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>';
       usage.parentElement.append(bar);
       usage.style.cssText='width:28px;height:28px';
       bar.append(launcher,usage);
       const profile=document.createElement('button');
       profile.className='has-[[data-profile-label-with-subtitle]]:h-auto';
       profile.innerHTML='<span class="relative isolate inline-flex shrink-0">NX</span><span class="text-start">Nova X</span>';
       bar.prepend(profile);
       const a=launcher.getBoundingClientRect(),b=usage.getBoundingClientRect();
       const hit=(el,r)=>el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
       const icon=launcher.firstChild.getBoundingClientRect();
       const ok=getComputedStyle(profile.firstChild).display==='none'&&profile.lastChild.offsetWidth>0&&
         hit(profile,profile.getBoundingClientRect())&&a.right<=b.left&&a.width>=28&&icon.width>=18&&icon.height>=18&&hit(launcher,a)&&hit(usage,b);
       // In the desktop footer the launcher follows Usage. Reproduce the
       // portion of the full-width row hidden by the shell's right gutter.
       const clip=document.createElement('div');
       clip.style.cssText='position:fixed;bottom:120px;left:40px;overflow:hidden;z-index:50';
       bar.replaceWith(clip);clip.append(bar);
       bar.style.cssText='display:flex;align-items:center;gap:4px;width:calc(100% + 26px)';
       bar.append(launcher);
       profile.style.cssText='flex:1;white-space:nowrap';
       profile.lastChild.textContent='A long account name for the narrow sidebar';
       const fits=width=>{
         clip.style.width=width+'px';
         const r=launcher.getBoundingClientRect(),u=usage.getBoundingClientRect();
         return r.right<=clip.getBoundingClientRect().right&&u.right<=r.left&&
           profile.getBoundingClientRect().right<=u.left&&hit(usage,u)&&
           [1,r.width/2,r.width-1].every(x=>launcher.contains(document.elementFromPoint(r.left+x,r.top+r.height/2)));
       };
       const standalone=fits(390)&&fits(210);
       bar.className='sidebar-item';
       const grouped=fits(390)&&fits(210);
       profile.remove();
       clip.replaceWith(usage);
       return ok&&standalone&&grouped;
     }),'Sky Dive 图标尺寸或与用量按钮的点击区域冲突');
     await page.locator('#usage-test').evaluate(el=>el.remove());
     check(await page.locator('.ctr-group').count()===3,'独立项目列表');
     await page.locator('.ctr-query').fill('Detail layout',{timeout:2500});
     check(await page.locator('.ctr-thread').count()===1,'会话筛选');
     await page.locator('.ctr-thread').click({timeout:2500});await settle();
     check(await page.locator('.topic').textContent()==='Detail layout','切换原生会话');
     await page.locator('.ctr-native').click({timeout:2500});await settle();
     check(await page.locator('#projectsHead').isVisible(),'恢复原生项目区');
     await page.locator('.ctr-nav [data-action=projects]').click({timeout:2500});await settle();
     check(await page.locator('.ctr-directory').isVisible(),'返回项目列表');
     await page.locator('.ctr-config').click({timeout:3000});await settle();
     const panel=page.locator('.ctr-options');
     check(await panel.isVisible(),'布局设置未打开');
     const toggle=async key=>{await panel.locator('input[name='+key+']').click({timeout:3000});await settle()};
     save('layout-06.png',await page.screenshot({animations:'disabled'}));
     const fullHeight=await page.locator('.ctr-main').evaluate(el=>el.clientHeight);
     await toggle('compact');
     check(await panel.locator('.ctr-effects').isVisible(),'紧凑布局未提供辉光与扫描线开关');
     check(await page.locator('.ctr-main').evaluate(el=>el.clientHeight)>fullHeight,'紧凑布局未释放空间');
     await toggle('compact');
     await toggle('nav');await toggle('footer');await toggle('tree');await toggle('tools');
     check(await panel.locator('.ctr-effects').isVisible(),'隐藏底栏后无法切换辉光与扫描线');
     check(await page.locator('.ctr-nav').isHidden()&&await page.locator('#new').isVisible(),'原生导航恢复');
     check(await page.locator('.ctr-foot').isHidden()&&await page.locator('[data-ct-relay-branch],.ctr-relay[data-tools]').count()===0,'模块关闭');
     await toggle('nav');await toggle('footer');await toggle('tree');await toggle('tools');
     await page.keyboard.press('Escape');await settle();
     check(await panel.isHidden()&&await composer.evaluate(el=>el===document.querySelector('#composer')),'弹窗关闭与原生输入区保留');
   }
   // Stream a synthetic turn in stages. No final answer exists at first.
   await page.evaluate(()=>{
     const feed=document.querySelector('#feed');
     const turn=document.createElement('div');
     turn.id='stream-probe';turn.dataset.virtualizedTurnContent='';
     turn.style.cssText='display:flex;flex-direction:column;gap:14px';
     turn.innerHTML=`<article data-user-message-bubble data-user-message-has-prompt="true">再检查一下 7 月 18 日的数据。</article>
       <div data-turn-transcript><div data-turn-activity-window><div data-turn-section="activity">正在核对每日金额和日期刻度…</div></div></div>`;
     feed.append(turn);
   });
   await settle();
   const probe=page.locator('#stream-probe');
   const readTurn=()=>probe.evaluate(el=>{
     const rows=[...el.querySelectorAll('*')];
     const badges=rows.filter(row=>getComputedStyle(row,'::before').content==='"助手"');
     return {count:badges.length,gap:badges[0]?.getBoundingClientRect().top-el.firstElementChild.getBoundingClientRect().bottom,
       highlighted:badges.length===1&&getComputedStyle(badges[0],'::before').backgroundColor==='rgb(255, 181, 8)',
       positions:rows.filter(e=>e.matches('[data-turn-section],[data-turn-response],[data-local-conversation-final-assistant]'))
         .map(row=>row.getBoundingClientRect().left+parseFloat(getComputedStyle(row).paddingLeft))};
   });
   const start=await readTurn();
   check(start.highlighted&&start.count===1,'进度出现时应立即显示 CODEX');
   await probe.evaluate(el=>{
     const status=el.querySelector('[data-turn-section]');
     status.style.cssText='display:flex;align-items:center;gap:9px;padding-top:16px;color:#c48a36;font-size:15px;line-height:24px';
     status.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 8Q12 1 22 8M6 12Q12 7 18 12M9 16Q12 14 15 16M12 20h.1"/></svg><span>正在重新连接 5/5</span>';
     el.scrollIntoView({block:'end'});
   });await settle();
   const aligned=()=>probe.evaluate(el=>{
     const row=el.querySelector('[data-ct-relay-reply=latest]');
     const status=el.querySelector('[data-turn-section] span').getBoundingClientRect();
     return ['::before','::after'].every(p=>{
       const css=getComputedStyle(row,p);
       if(css.position==='static')return css.translate==='none';
       return css.translate.includes('-50%')&&Math.abs(row.getBoundingClientRect().top+parseFloat(css.top)-status.top-status.height/2)<2;
     });
   });
   check(await aligned(),'重连提示与 CODEX 标签、箭头未对齐');
   if(name==='light')save('reconnect.png',await probe.screenshot({animations:'disabled'}));
   await probe.evaluate(el=>el.querySelector('[data-turn-section]').style.paddingTop='0px');await settle();
   check(await aligned(),'重连留白消失后标识未回到首行');
   await probe.evaluate(el=>{
     const status=el.querySelector('[data-turn-section]');
     status.removeAttribute('style');status.textContent='正在核对每日金额和日期刻度…';
   });await settle();
   await probe.evaluate(el=>{
     el.querySelector('[data-turn-activity-window]').insertAdjacentHTML('beforeend','<details><summary>已查看 1 个文件</summary>Monitor.css</details>');
     el.insertAdjacentHTML('beforeend','<div data-turn-response="streaming"><div data-markdown-text-style="assistant-message">日期没有</div></div>');
     el.scrollIntoView({block:'end'});
   });
   await settle();
   const writing=await readTurn();
   check(writing.highlighted&&writing.positions.length===2&&writing.positions.every(x=>x===start.positions[0]),'流式正文与工具记录重复标签或错位');
   if(name==='light')save('streaming.png',await page.screenshot({animations:'disabled'}));
   await probe.evaluate(el=>{
     const row=el.querySelector('[data-turn-response]');
     row.dataset.turnResponse='answer';
     row.firstElementChild.dataset.localConversationFinalAssistant='true';
     row.firstElementChild.append('偏移。');
   });
   await settle();
   const done=await readTurn();
   check(done.highlighted&&done.positions.every(x=>x===start.positions[0]),'完成后标签重复或缩进跳变');
   await probe.evaluate(el=>el.querySelector('[data-turn-transcript]').remove());await settle();
   const replaced=await readTurn();
   check([start,writing,done,replaced].every(t=>Math.abs(t.gap-4)<.5),'流式回复和最终回复的间距不一致');
   check(replaced.highlighted&&replaced.positions[0]===start.positions[0],'进度区卸载后标识丢失');
   await probe.evaluate(el=>{
     el.insertAdjacentHTML('beforeend',`<div data-turn-transcript>
       <div data-user-message-bubble data-user-message-has-prompt="true">列出变化。</div>
       <div data-turn-section="activity" data-open="false">已收起</div>
       <div data-transcript-key="work">正在对比</div>
       <div data-turn-response="progress">共有两项变化</div></div>`);
   });
   await settle();
   check(await probe.evaluate(el=>{
     const old=el.querySelector('[data-turn-response=answer]'),active=el.querySelector('[data-transcript-key]');
     return el.querySelectorAll('[data-ct-relay-reply=latest]').length===1&&
       old.dataset.ctRelayReply==='lead'&&active.dataset.ctRelayReply==='latest'&&
       el.querySelector('[data-turn-response=progress]').dataset.ctRelayReply==='part'&&
       !el.querySelector('[data-open=false]').hasAttribute('data-ct-relay-reply')&&
       getComputedStyle(old,'::before').backgroundColor==='rgba(0, 0, 0, 0)';
   }),'新一轮进度没有接替高亮或已折叠内容占用标签');
   await probe.evaluate(el=>el.remove());await settle();
   await page.evaluate(()=>{document.querySelector('textarea').value='测试草稿';document.querySelector('#mode').click()});
   check(await page.locator('.ctr-relay,[data-ct-relay-compact],[data-ct-relay-wide],[data-ct-relay-main],[data-ct-relay-reply]').count()===0,'清理失败');
   await page.locator('#mode').click();await settle();
   check(await page.locator('.ctr-top').count()===1&&await page.locator('textarea').inputValue()==='测试草稿','重载失败');
   if(split){
     await page.evaluate(()=>document.querySelector('#feed').style.width='850px');await settle();
     check((await measure()).user.placement==='absolute','拖动分屏后未恢复');
   }
   // Reproduce the desktop's second width cap. A fluid demo alone cannot
   // detect a regression to a centered, narrow conversation on desktop.
   if(name==='light'){
     const sizing=await page.evaluate(()=>{
       const feed=document.querySelector('#feed'),input=document.querySelector('#composer');
       for(const el of [feed,input]){
         el.style.cssText+=';--thread-content-max-width:732px;max-width:var(--thread-content-max-width)';
       }
       input.dataset.composerRadiusVariant='large';
       input.style.setProperty('--composer-border-radius','28px');
       const available=feed.parentElement.clientWidth;
       return [feed.clientWidth/available,input.clientWidth/available,getComputedStyle(input).getPropertyValue('--composer-border-radius').trim()];
     });
     check(sizing[0]>.92&&sizing[1]>.92&&sizing[2]==='0px','桌面会话或输入区仍有宽度和圆角限制');
     await page.evaluate(()=>{
       const main=document.querySelector('main');
       for(const n of main.children)n.style.display='none';
       main.insertAdjacentHTML('beforeend','<div data-scheduled-tasks-main><button role="tab" aria-selected="true">全部</button><ul><li data-automation-card>每日检查</li></ul></div>');
     });
     await settle();
     const schedule=await page.evaluate(()=>{
       const label=document.querySelector('.ctr-module'),tab=document.querySelector('main [role=tab]');
       const box=tab.getBoundingClientRect();
       return {kind:document.querySelector('main').dataset.ctRelayPage,heading:label.textContent,
         clear:label.getBoundingClientRect().bottom<=box.top+1,ink:getComputedStyle(tab).color,
         reachable:document.elementFromPoint(box.left+5,box.top+5)===tab};
     });
     check(schedule.kind==='schedule'&&schedule.heading==='定时任务'&&schedule.clear&&schedule.reachable,'定时任务识别及首行遮挡');
     check(schedule.ink==='rgb(33, 17, 4)','选中标签前景色');
     await page.emulateMedia({forcedColors:'active'});await settle();
     check(await page.locator('.ctr-relay').isHidden()&&await page.locator('[data-ct-relay-page],[data-ct-relay-mirror]').count()===0,'高对比模式未恢复原生导航');
     await page.emulateMedia({forcedColors:'none'});await settle();
     check(await page.locator('[data-ct-relay-page=schedule]').count()===1,'退出高对比模式未恢复');
     await page.setViewportSize({width:2560,height:1392});
     await page.evaluate(()=>{
       document.body.style.gridTemplateRows='82px minmax(0,1fr)';
       document.querySelector('#window').removeAttribute('data-relay-demo-menu');
       const menu=document.createElement('div');
       menu.className='h-toolbar-sm bg-(--header-tint)';
       menu.style.cssText='position:fixed;inset:0 0 auto;height:36px;z-index:40';
       menu.innerHTML='<button style="width:320px">文件　编辑　视图　帮助</button>';
       document.body.append(menu);
     });
     await settle();
     const fits=await page.evaluate(()=>{
       const nav=document.querySelector('.ctr-top'),r=nav.getBoundingClientRect();
       const native=document.querySelector('[data-ct-relay-menu] button'),rect=native.getBoundingClientRect();
       return nav.hasAttribute('data-docked')&&rect.left>=nav.querySelector('.ctr-brand').getBoundingClientRect().right&&
         native.contains(document.elementFromPoint(rect.left+4,rect.top+4))&&
         nav.querySelector('button').getBoundingClientRect().right<=innerWidth-156&&r.bottom<=36&&nav.scrollWidth<=nav.clientWidth+1&&
         document.querySelector('.ctr-main').getBoundingClientRect().top===88&&
         [...nav.querySelectorAll('button')].every(b=>{const p=b.getBoundingClientRect();return b.contains(document.elementFromPoint(p.left+10,p.top+10))});
     });
     check(fits,'窗口菜单栏嵌入或按钮遮挡');
     await page.evaluate(()=>{
       document.querySelector('[data-scheduled-tasks-main]').remove();
       for(const n of document.querySelector('main').children)n.style.display='';
       const shell=document.querySelector('#window');
       const toggle=document.createElement('button');
       toggle.dataset.threadSummaryPanelToggle='true';
       toggle.setAttribute('aria-pressed','true');
       toggle.onclick=()=>toggle.setAttribute('aria-pressed',String(toggle.getAttribute('aria-pressed')!=='true'));
       shell.append(toggle);
       shell.insertAdjacentHTML('beforeend','<div data-app-shell-main-titlebar style="position:absolute;top:36px;right:0;height:46px">会话标题</div>');
       shell.querySelector('[data-app-shell-main-titlebar]').style.left=document.querySelector('main').getBoundingClientRect().left+'px';
       const titleArea=shell.querySelector('[data-app-shell-main-titlebar]');
       titleArea.style.cssText+=';display:flex;align-items:center;background:#1c1006';
       titleArea.innerHTML='<div data-app-shell-page-header style="flex:1;min-width:0"><button aria-haspopup="menu" style="max-width:100%"><span data-thread-title style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Detail layout</span>⌄</button></div><div data-app-shell-header-toolbar><button>在外部打开 ⌄</button></div>';
       shell.style.position='relative';
       document.querySelector('#nav').insertAdjacentHTML('afterbegin','<div data-sidebar-primary-navigation><button>资料空间</button><button>代码审查</button><button aria-haspopup="menu" aria-expanded="false">更多</button><button data-sidebar-destination="dot">dot</button></div>');
       document.body.insertAdjacentHTML('beforeend','<div role="menu"><button role="menuitem" data-highlighted>显示侧边栏</button></div>');
     });
     await settle();
     check(await page.evaluate(()=>Math.abs(document.querySelector('[data-app-shell-main-titlebar]').getBoundingClientRect().top-document.querySelector('.ctr-main').getBoundingClientRect().top-3)<1),'会话栏未进入主框');
     check(await page.evaluate(()=>{
       const shell=document.querySelector('[data-ct-relay-title]');
       const shadow=()=>getComputedStyle(shell).boxShadow;
       const base=shadow();
       document.querySelector('.ctr-config').click();
       document.querySelector('.ctr-replay').click();
       const first=shadow();
       document.dispatchEvent(new WheelEvent('wheel'));
       return first==='none'&&shadow()===base&&base!=='none';
     }),'标题分隔线应随标题出现');
     check(await page.locator('.ctr-session').isVisible(),'会话栏目标题');
     check(await page.locator('.ctr-name').textContent()==='CodexUi','当前项目路径');
     const titleFits=()=>page.evaluate(()=>{
       const area=document.querySelector('[data-app-shell-main-titlebar]');
       const box=sel=>document.querySelector(sel).getBoundingClientRect();
       const action=box('[data-app-shell-header-toolbar] button');
       return box('.ctr-session').right<=box('[data-app-shell-page-header] button').left&&
         box('[data-app-shell-page-header] button').right<=action.left&&action.right<=area.getBoundingClientRect().right;
     });
     check(await titleFits(),'会话前缀与原生控件重叠');
     // The desktop menu survives while the host replaces the feed and title independently.
     const checkBar=async (step,height=60)=>{
       await settle();
       const dims=await page.evaluate(()=>{
         const rect=sel=>document.querySelector(sel).getBoundingClientRect();
         const menu=rect('.h-toolbar-sm'),top=rect('.ctr-top');
         return [menu.height,top.height,top.width-menu.width,...[...document.querySelectorAll('.ctr-rim')].map(el=>el.getBoundingClientRect().top-menu.bottom)];
       });
       check(dims.join(',')===[height,height,0,8,8].join(','),step+' 顶栏和边框 '+dims);
     };
     await page.locator('#feed').evaluate(el=>el.hidden=true);
     await checkBar('新建对话');
     check(await page.locator('[data-ct-relay-page=new]').count()===1,'新建页识别');
     await page.locator('#composer').evaluate(form=>{
       form.insertAdjacentHTML('beforebegin',`<div id="home-rail" data-composer-rail-placement="responsive" style="border-radius:16px">
         <div data-composer-utility-rail style="padding:6px;background:white">
           <div data-composer-utility-bar-scroll-area role="group">
             <button data-composer-navigation-target="run-location" style="background:white">此计算机 ⌄</button>
             <button data-composer-navigation-target="workspace-project" style="background:white" aria-expanded="true">项目 ⌄</button>
           </div>
         </div></div>`);
     });
     const rail=page.locator('#home-rail');
     check(await rail.evaluate(el=>{
       const style=s=>getComputedStyle(el.querySelector(s));
       return getComputedStyle(el).borderRadius==='0px'&&
         style('[data-composer-utility-rail]').backgroundColor==='rgb(43, 26, 8)'&&
         style('button').backgroundColor==='rgb(28, 16, 6)'&&
         style('[aria-expanded]').backgroundColor==='rgb(57, 36, 12)';
     }),'新建页工具条、运行位置与项目底色');
     await rail.evaluate(el=>el.remove());
     check(await page.locator('.ctr-session strong:visible').textContent({timeout:2000})==='新建会话'&&
       await page.locator('.ctr-module').isHidden()&&await titleFits(),'新建页标题重复或遮挡');
     await page.evaluate(()=>{
       document.querySelector('#composer').hidden=true;
       document.querySelector('[data-app-shell-main-titlebar]').hidden=true;
     });
     await checkBar('切换时等待内容');
     await page.evaluate(()=>{
       document.querySelector('#composer').hidden=false;
       document.querySelector('#feed').hidden=false;
       document.querySelector('#window').removeAttribute('data-app-shell-titlebar');
     });
     await checkBar('标题栏重挂载前');
     await page.evaluate(()=>{
       const shell=document.querySelector('#window');
       shell.dataset.appShellTitlebar='';
       const old=shell.querySelector('[data-app-shell-main-titlebar]');
       const active=old.cloneNode(true);active.hidden=false;
       shell.append(active);
     });
     await checkBar('新旧标题行并存');
     check(await page.locator('.ctr-session').isVisible(),'切换后未识别可见标题行');
     await page.locator('[data-app-shell-main-titlebar][hidden]').evaluate(el=>el.remove());
     await checkBar('切换完成');
     check(await page.locator('.ctr-session strong').textContent()==='会话记录'&&await titleFits(),'切换后标题错误或重叠');
     // Windows 26.1215 uses the application menu height token. Reproduce
     // a ~1943 × 1305 window at 125% with separate 44 and 56 CSS px rows.
     await page.setViewportSize({width:1554,height:1044});
     await page.evaluate(()=>{
       document.body.style.gridTemplateRows='100px minmax(0,1fr)';
       const row=document.querySelector('[data-app-shell-main-titlebar]');
       row.style.top='44px';row.style.height='56px';
       row.style.left=document.querySelector('main').getBoundingClientRect().left+'px';
       const old=document.querySelector('.h-toolbar-sm'),bar=document.createElement('div');
       old.hidden=true;
       bar.id='new-menu';bar.className='z-40 flex h-(--app-shell-application-menu-height) items-center bg-(--header-tint)';
       bar.style.cssText='display:flex;position:fixed;inset:0 0 auto;--app-shell-application-menu-height:44px;height:var(--app-shell-application-menu-height);z-index:40';
       bar.innerHTML=['☰','←','→','文件','编辑','视图','帮助'].map(t=>'<button>'+t+'</button>').join('');
       document.body.append(bar);
     });
     await settle();
     const currentBar=await page.evaluate(()=>{
       const bar=document.querySelector('#new-menu'),r=bar.getBoundingClientRect();
       const box=s=>document.querySelector(s).getBoundingClientRect();
       const top=box('.ctr-top'),main=box('.ctr-main'),title=box('[data-app-shell-main-titlebar]');
       const hit=[...bar.querySelectorAll('button:not([data-ct-relay-native-heading])'),...document.querySelectorAll('.ctr-tab'),document.querySelector('.ctr-top [data-action=commands]')].every(button=>{
         const rect=button.getBoundingClientRect();
         return button.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
       });
       return [bar.hasAttribute('data-ct-relay-menu'),r.height,top.top,top.height,main.top-r.bottom,title.top-main.top,hit];
     });
     check(currentBar.join(',')==='true,60,0,60,8,3,true'&&await titleFits(),'新版菜单栏未合并或按钮被遮挡 '+currentBar);
     save('windows-menu.png',await page.screenshot({clip:{x:0,y:0,width:1554,height:150}}));
     const checkDivider=async()=>{
       const delta=await page.evaluate(()=>{
         const brand=document.querySelector('.ctr-brand');
         const name=brand.querySelector('strong'),text=name.getBoundingClientRect(),bounds=brand.getBoundingClientRect();
         if(name.textContent!=='INTERLINK PROTOCOL'||text.left<bounds.left||text.right>bounds.right)return Infinity;
         const center=brand.getBoundingClientRect().right-parseFloat(getComputedStyle(brand).borderRightWidth)/2;
         const edge=s=>document.querySelector(s).getBoundingClientRect();
         return center-(edge('.ctr-side').right+edge('.ctr-main').left)/2;
       });
       check(Math.abs(delta)<.51,'顶栏与分栏中心偏差 '+delta+' px');
     };
     await checkDivider();
     const sidebar=page.locator('#app aside').first();
     const originalBasis=await sidebar.evaluate(el=>el.style.flexBasis);
     // 1566 × 1182 physical pixels at 150% scaling, with a wide sidebar.
     // Check caption clearance and the actual clickable areas on both sides
     // of the old fixed 1120px cutoff.
     for(const width of [1042,960,1120,1119]){
       await page.setViewportSize({width,height:786});
       await page.evaluate(()=>{
         document.querySelector('#app aside').style.flexBasis='355px';
         document.querySelector('[data-app-shell-main-titlebar]').style.left='355px';
       });
       await settle();
       const fit=await page.evaluate(()=>{
         const bar=document.querySelector('#new-menu'),top=document.querySelector('.ctr-top');
         const rect=s=>document.querySelector(s).getBoundingClientRect();
         const buttons=[...document.querySelectorAll('#new-menu button:not([data-ct-relay-native-heading]),.ctr-top button')];
         return top.hasAttribute('data-docked')&&bar.getBoundingClientRect().height===50&&
           rect('.ctr-main').top===58&&rect('[data-app-shell-main-titlebar]').top===61&&
           rect('.ctr-top [data-action=commands]').right<=innerWidth-156&&
           buttons.length===9&&buttons.every(b=>{
             const r=b.getBoundingClientRect();
             return r.width>=24&&b.scrollWidth<=b.clientWidth+1&&
               b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
           });
       });
       check(fit&&await titleFits()&&await fourTabs(),'窄窗顶栏错位或控件被遮挡 '+width);
       await checkDivider();
       if(width===1042)save('windows-narrow.png',await page.screenshot({clip:{x:0,y:0,width,height:124}}));
     }
     await page.setViewportSize({width:1554,height:1044});
     await sidebar.evaluate((el,value)=>{
       el.style.flexBasis=value;
       document.querySelector('[data-app-shell-main-titlebar]').style.left=document.querySelector('main').getBoundingClientRect().left+'px';
     },originalBasis);
     await settle();
     for(const basis of ['294px','425.5px','516px',originalBasis]){
       await sidebar.evaluate((el,value)=>el.style.flexBasis=value,basis);
       await settle();await checkDivider();
     }
     await switchMenus();
     check(await page.locator('.ctr-tab:visible').count()===0&&await page.locator('#new-menu button').evaluateAll(nodes=>nodes.length===7&&nodes.every(b=>{
       const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
     })),'原生菜单切回后按钮遮挡');
     await switchMenus();
     await page.evaluate(()=>{
       const old=document.querySelector('#new-menu');
       const bar=document.createElement('div');
       bar.id=old.id;bar.className='future-menu';bar.setAttribute('role','menubar');
       bar.style.cssText=old.style.cssText;
       bar.innerHTML=['File','Edit','View','Help'].map(t=>'<button role="menuitem">'+t+'</button>').join('');
       old.replaceWith(bar);
     });await settle();
     check(await page.locator('#new-menu[data-ct-relay-menu]').count()===1&&await fourTabs(),'更换宿主类名后丢失独立菜单');
     await tab(2).click();await settle();
     save('relay-menu.png',await page.screenshot({clip:{x:0,y:0,width:1554,height:404}}));
     await page.keyboard.press('Escape');
     await page.evaluate(()=>{
       const old=document.querySelector('#new-menu'),bar=document.createElement('div');
       bar.id=old.id;bar.style.cssText=old.style.cssText;
       bar.innerHTML='<button>←</button><button>文件</button><button>编辑</button>';
       old.replaceWith(bar);
     });await settle();
     check(await page.locator('#new-menu[data-ct-relay-menu]').count()===1,'宿主未提供菜单角色时无法识别顶栏');
     check(await page.locator('#new-menu').evaluate(el=>getComputedStyle(el).backgroundColor==='rgb(218, 150, 22)'),'无类名顶栏背景');
     await page.setViewportSize({width:1024,height:847});await settle();
     await checkDivider();
     check(await page.locator('#new-menu button:visible').count()===1&&await fourTabs(),'窄窗口菜单重复或导航丢失');
     await tab(3).click({timeout:2200});
     check(await menuItem('about').isVisible(),'窄窗口帮助菜单');
     await page.keyboard.press('Escape');
     await switchMenus();
     check(await page.locator('#new-menu button:visible').count()===3&&await page.locator('.ctr-tab:visible').count()===0,'窄窗口未恢复原生菜单');
     await switchMenus();
     await page.evaluate(()=>{
       document.querySelector('#new-menu').remove();
       document.querySelector('.h-toolbar-sm').hidden=false;
       document.body.style.gridTemplateRows='82px minmax(0,1fr)';
       const row=document.querySelector('[data-app-shell-main-titlebar]');
       row.style.top='36px';row.style.height='46px';
     });
     await page.setViewportSize({width:1390,height:900});
     await checkBar('中等窗口',50);
     await page.locator('#feed').evaluate(el=>el.hidden=true);
     await checkBar('中等窗口新建',50);
     await page.locator('.ctr-options input[name=compact]').evaluate(el=>el.click());
     await checkBar('紧凑布局新建',44);
     await page.locator('#feed').evaluate(el=>el.hidden=false);
     await checkBar('紧凑布局切换',44);
     await page.locator('.ctr-options input[name=compact]').evaluate(el=>el.click());
     await page.setViewportSize({width:2560,height:1392});
     await checkBar('恢复宽屏');
     await page.locator('[data-app-shell-main-titlebar]').evaluate(el=>{
       el.style.width='640px';
       el.querySelector('[data-thread-title]').textContent='超长会话标题'.repeat(20);
     });await settle();
     check(await page.locator('.ctr-path').isHidden()&&await titleFits(),'窄栏会话标题');
     check(await page.evaluate(()=>{
       const bar=document.querySelector('[data-ct-relay-menu]').getBoundingClientRect();
       return bar.height===60&&document.querySelector('.ctr-top').getBoundingClientRect().height===60&&
         [...document.querySelectorAll('.ctr-rim')].every(el=>el.getBoundingClientRect().top-bar.bottom===8);
     }),'宽屏会话顶栏高度或两栏间距');
     const summary=page.locator('[data-thread-summary-panel-toggle]');
     check(await summary.getAttribute('aria-pressed')==='false','初次收起摘要');
     await summary.evaluate(el=>el.click());await settle();
     check(await summary.getAttribute('aria-pressed')==='true','允许手动打开摘要');
     const visibleNav=()=>page.locator('.ctr-nav button[data-action]:visible').evaluateAll(nodes=>nodes.map(n=>n.dataset.action).join(','));
     const nativeExtras=page.locator('#nav [data-sidebar-primary-navigation] button:not([data-sidebar-destination=dot])');
     check(await visibleNav()==='new,projects,schedule,plugins,sites'&&await page.locator('[data-sidebar-destination=dot]').isHidden(),'导航项过滤或顺序');
     check(await nativeExtras.evaluateAll(nodes=>nodes.length===3&&nodes.every(n=>getComputedStyle(n).display==='none')),'隐藏项仍在原生侧栏占位');
     check(await page.locator('.ctr-stage').evaluate(el=>el.style.getPropertyValue('--rl-nav')==='255px'),'隐藏导航项后未释放三行高度');
     await nativeExtras.first().evaluate(el=>el.onclick=()=>el.dataset.opened='true');
     await tab(0).click();await menuItem('files').click({timeout:2200});await settle();
     check(await nativeExtras.first().getAttribute('data-opened')==='true','隐藏左侧导航影响 FILE 菜单的资料空间');
     await tab(2).click();await menuItem('nav').click();await settle();
     check(await nativeExtras.evaluateAll(nodes=>nodes.every(n=>!n.hasAttribute('data-ct-relay-mirror'))),'关闭独立导航后未还原侧栏');
     await tab(2).click();await menuItem('nav').click();await settle();
     check(await visibleNav()==='new,projects,schedule,plugins,sites','重新启用导航后隐藏项重现');
     save('navigation.png',await page.locator('.ctr-nav').screenshot());
     check(await page.locator('[role=menuitem][data-highlighted]').evaluate(el=>getComputedStyle(el).backgroundColor==='rgb(255, 181, 8)'),'下拉选中态');
     await page.setViewportSize({width:1024,height:847});await settle();
     check(await page.locator('.ctr-top[data-docked]').count()===0,'窄窗未退出嵌入');
   }
 }
 await page.close();return {actual,png};
}
async function run(){
 const pixelmatch=(await import('pixelmatch')).default;
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const scenario of scenarios){
    const [name,w,h]=scenario;
    const before=fs.existsSync(path.join(root,'output/before/RELAY.html'))?await render(browser,scenario,'output/before/RELAY.html',false):null;
    const after=await render(browser,scenario,'RELAY.html',true);
    let changed=null;
    if(before){
      const diff=new PNG({width:w,height:h});
      changed=pixelmatch(PNG.sync.read(before.png).data,PNG.sync.read(after.png).data,diff.data,w,h,{threshold:.15});
      save(name+'-diff.png',PNG.sync.write(diff));
    }
    results.push({name,before:before?.actual,after:after.actual,changed});
  }
 }finally{await browser.close()}
 const data=JSON.stringify({errors,results,host:process.argv[2]==='--host-css'},null,2);
 save('metrics.json',data);
 const template=fs.readFileSync(path.join(__dirname,'report.html'),'utf8');
 save('index.html',template.replace('/*REPORT*/null',()=>data.replaceAll('<','\\u003c')));
 if(errors.length)throw Error(errors.join('\n'));
 console.log('PASS: '+results.map(r=>r.name).join(', ')+' · '+out);
}
run().catch(e=>{console.error(e);process.exitCode=1});
