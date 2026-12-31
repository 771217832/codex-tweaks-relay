const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));
const dom=new JSDOM(fs.readFileSync(require.resolve('../RELAY.html'),'utf8'),{
 runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
 w.ResizeObserver=class{observe(){} disconnect(){}};
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.HTMLElement.prototype.getBoundingClientRect=function(){
   const width=w.innerWidth,bar=this.tagName==='ASIDE';
   if(this.id==='window')return {left:0,top:0,width,height:42,bottom:42,right:width};
   const left=bar?0:width*.23,right=bar?width*.23:width;
   return {left,right,width:right-left,top:42,bottom:1080,height:1038};
 };
 w.innerWidth=1920;
}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s);
const click=s=>{const b=$(s);assert.ok(b&&!b.disabled,s);b.click()};
const wait=()=>new Promise(res=>w.requestAnimationFrame(()=>w.requestAnimationFrame(res)));
(async()=>{
 if(errors.length)throw errors[0];
 assert.equal(d.querySelectorAll('.ctr-key').length,9);
 assert.equal($('.ctr-quota'),null);
 const workspace=$('[data-ct-relay-page]'),shell=$('.ctr-relay');
 const modal=d.createElement('div');
 modal.setAttribute('role','alertdialog');
 d.body.append(modal);
 for(const attr of ['inert','aria-hidden']){
   workspace.setAttribute(attr,'true');await wait();
   assert.equal($('[data-ct-relay-page]'),workspace,'Keep the workspace behind a modal');
   assert.equal(shell.hidden,false);
   workspace.removeAttribute(attr);await wait();
   assert.equal($('.ctr-relay'),shell);
 }
 const regions=[$('aside'),$('#window'),$('#feed')];
 const layout=shell.style.cssText;
 modal.setAttribute('role','dialog');
 for(const region of regions)region.setAttribute('aria-hidden','true');
 await wait();
 assert.equal(workspace.getAttribute('data-ct-relay-page'),'chat','Keep the session behind a partially masked shell');
 assert.ok($('aside').hasAttribute('data-ct-relay-side'));
 assert.equal(shell.style.cssText,layout);
 for(const region of regions)region.removeAttribute('aria-hidden');
 modal.remove();await wait();
 assert.equal(shell.style.cssText,layout);
 workspace.setAttribute('inert','');await wait();
 assert.equal($('[data-ct-relay-page]'),null,'An inactive page without a dialog must reset');
 workspace.removeAttribute('inert');await wait();
 assert.equal($('[data-ct-relay-page]'),workspace);
 assert.equal(d.querySelectorAll('#projects [data-ct-relay-end]').length,3);
 assert.ok($('#projects [data-ct-relay-branch]'));
 assert.equal($('#pins [data-ct-relay-branch],#pins [data-ct-relay-end]'),null);
 const group=d.createElement('div');
 group.dataset.appActionSidebarProjectListId='sample';
 group.innerHTML='<div><button data-app-action-sidebar-thread-row></button></div><div><button data-app-action-sidebar-thread-row></button></div><button>更多</button>';
 $('#nav').append(group);await wait();
 assert.ok(group.firstChild.firstChild.hasAttribute('data-ct-relay-branch'));
 group.children[1].hidden=true;await wait();
 assert.ok(group.firstChild.firstChild.hasAttribute('data-ct-relay-end'));
 group.remove();
 for(const id of ['schedule','sites','plugins','commands']){click('[data-action='+id+']');assert.ok($('dialog').open);click('#close')}
 click('#projectsHead');click('[data-action=projects]');assert.equal($('#projects').hidden,false);
 click('[data-action=new]');assert.equal($('.topic').textContent,'新建会话');
 $('textarea').value='<test> 中文';click('#send');assert.equal($('#feed article').textContent,'<test> 中文');
 click('#back');assert.equal($('.topic').textContent,'Chart rework');
 click('#more');click('#options button');assert.equal($('#pins').children.length,2);
 click('#more');click('#options button');assert.equal($('#pins').children.length,3);
 $('#sites').remove();await wait();assert.ok($('[data-action=sites]').disabled);
 // An actual desktop thread can be named exactly like an unavailable navigation item.
 const row=d.createElement('div');row.setAttribute('data-app-action-sidebar-thread-row','');
 row.innerHTML='<button aria-label="站点"><span data-thread-title>站点</span></button>';
 $('#pins').append(row);await wait();
 assert.ok($('[data-action=sites]').disabled);assert.ok(!row.querySelector('[data-ct-relay-mirror]'));
 assert.ok($('#window').hasAttribute('data-ct-relay-title'));row.remove();
 // Project names, settings tabs and hidden pages must never become commands.
 const decoys=d.createElement('div');
 decoys.innerHTML='<a href="/local/123">站点</a><button data-settings-panel-slug="sites">站点</button><div data-app-shell-active-page="false"><button>站点</button></div><button data-sidebar-project-destination>站点</button>';
 $('#nav').prepend(decoys);await wait();
 assert.ok($('[data-action=sites]').disabled);assert.equal(decoys.querySelector('[data-ct-relay-mirror]'),null);
 decoys.remove();
 $('#plugins').setAttribute('aria-disabled','true');await wait();
 assert.ok($('[data-action=plugins]').disabled);assert.ok(!$('#plugins').hasAttribute('data-ct-relay-mirror'));
 $('#plugins').removeAttribute('aria-disabled');await wait();
 assert.ok(!$('[data-action=plugins]').disabled);
 w.innerWidth=760;w.dispatchEvent(new w.Event('resize'));await wait();
 assert.ok($('.ctr-relay').hidden);assert.equal($('[data-ct-relay-mirror]'),null);
 w.innerWidth=1920;w.dispatchEvent(new w.Event('resize'));await wait();
 assert.equal($('.ctr-relay').hidden,false);
 const main=$('main'),content=[...main.childNodes];
 for(const [marker,kind,label] of [
   ['scheduled-tasks-main','schedule','定时任务'],['plugin-impression-id','plugins','插件'],
   ['settings-panel','settings','设置'],['library-item','files','资料空间'],
   ['sites-usage-summary','sites','站点'],['projects-rows','projects','项目'],
   ['desktop-search','search','搜索'],['skill-icon','skills','技能'],
   ['app-action-review-scroll','review','审查'],['codex-composer-root','new','新建会话'],
   ['unknown-page','other','工作区']
 ]){
   main.innerHTML='<div hidden><div data-thread-find-target="conversation"></div></div><div data-'+marker+'></div>';
   await wait();
   assert.equal(main.dataset.ctRelayPage,kind);
   assert.equal($('.ctr-module').textContent,label);assert.equal($('.ctr-module').hidden,false);
   if(kind==='schedule')assert.equal($('[data-action=schedule]').getAttribute('aria-pressed'),'true');
 }
 main.replaceChildren(...content);await wait();
 assert.equal(main.dataset.ctRelayPage,'chat');assert.equal($('.ctr-module').hidden,true);
 $('#feed').hidden=true;await wait();assert.equal(main.dataset.ctRelayPage,'new');
 $('#feed').hidden=false;await wait();assert.equal(main.dataset.ctRelayPage,'chat');
 const page=d.createElement('div');page.dataset.appShellActivePage='true';page.style.display='contents';
 main.append(page);await wait();assert.equal(main.dataset.ctRelayPage,'other');
 page.dataset.scheduledTasksMain='';await wait();assert.equal(main.dataset.ctRelayPage,'schedule');
 page.remove();await wait();assert.equal(main.dataset.ctRelayPage,'chat');
 const fixture=d.createElement('div');
 fixture.dataset.appActionSidebarScroll='';
 fixture.innerHTML='<div data-app-action-sidebar-project-row data-app-action-sidebar-project-label="Alpha" data-app-action-sidebar-project-id="a"></div><div data-app-action-sidebar-project-list-id="a"><button data-app-action-sidebar-thread-row data-app-action-sidebar-thread-title="任务 A"></button></div>';
 $('#nav').prepend(fixture);await wait();
 assert.equal($('.ctr-thread').textContent,'任务 A');
 let opened=0;fixture.querySelector('button').onclick=()=>opened++;
 click('.ctr-thread');assert.equal(opened,1);
 const threads=fixture.lastElementChild,more=d.createElement('button');
 const addThread=n=>{
   const row=threads.firstElementChild.cloneNode();
   row.dataset.appActionSidebarThreadTitle='Older '+n;
   threads.insertBefore(row,more);
 };
 threads.append(more);
 for(let n=2;n<=5;n++)addThread(n);
 threads.dataset.appActionSidebarProjectShowAll='false';
 more.textContent='展开显示';
 more.onclick=()=>{
   const expand=threads.dataset.appActionSidebarProjectShowAll==='false';
   if(expand)addThread(6);else more.previousElementSibling.remove();
   threads.dataset.appActionSidebarProjectShowAll=String(expand);
   more.textContent=expand?'Show less':'Show more';
 };
 await wait();assert.equal($('.ctr-group small').textContent,'05');
 click('.ctr-pager');await wait();
 assert.equal($('.ctr-group small').textContent,'06');
 assert.equal($('.ctr-pager').getAttribute('aria-expanded'),'true');
 const search=$('.ctr-query');
 search.value='Older 6';search.dispatchEvent(new w.Event('input'));
 assert.equal($('.ctr-pager'),null);assert.equal($('.ctr-thread').textContent,'Older 6');
 search.value='';search.dispatchEvent(new w.Event('input'));
 click('.ctr-pager');await wait();
 assert.equal($('.ctr-group small').textContent,'05');
 more.textContent='Archive';click('.ctr-pager');await wait();
 assert.equal($('.ctr-pager'),null);assert.equal(threads.children.length,6);
 more.remove();await wait();assert.equal($('.ctr-pager'),null);
 // Section pagination is independent of individual projects' chat limits.
 const section=d.createElement('section');
 section.dataset.appActionSidebarSection='';
 section.dataset.appActionSidebarSectionHeading='项目';
 section.append(...fixture.children);fixture.append(section);
 const addProject=name=>{
   const head=section.firstElementChild.cloneNode();
   head.dataset.appActionSidebarProjectId=name;
   head.dataset.appActionSidebarProjectLabel=name;
   const rows=threads.cloneNode(false);
   rows.dataset.appActionSidebarProjectListId=name;
   rows.append(threads.firstElementChild.cloneNode());
   section.append(head,rows);
   return rows;
 };
 for(let n=2;n<=9;n++)addProject('Sample '+n);
 const next=d.createElement('button');next.textContent='展开显示';
 section.append(next);
 let selected=0;
 next.onclick=()=>{
   const rows=addProject('CastleGameDemo');
   rows.firstChild.onclick=()=>selected++;
   next.remove();
 };
 await wait();
 search.value='castle';search.dispatchEvent(new w.Event('input'));
 click('.ctr-project-pager');await wait();
 assert.equal($('.ctr-group span').textContent,'CastleGameDemo');
 click('.ctr-thread');assert.equal(selected,1);
 search.value='';search.dispatchEvent(new w.Event('input'));
 assert.equal(d.querySelectorAll('.ctr-group').length,10);
 assert.equal($('.ctr-project-pager'),null);
 const scroller=$('.ctr-list');
 Object.defineProperty(scroller,'scrollHeight',{value:500,configurable:true});
 Object.defineProperty(scroller,'clientHeight',{value:200,configurable:true});
 Object.defineProperty(fixture,'scrollHeight',{value:800});
 Object.defineProperty(fixture,'clientHeight',{value:300});
 scroller.scrollTop=300;scroller.dispatchEvent(new w.Event('scroll'));
 assert.equal(fixture.scrollTop,500);
 delete scroller.scrollHeight;delete scroller.clientHeight;
 fixture.remove();await wait();
 for(let i=0;i<2;i++){
 click('#mode');assert.equal($('.ctr-relay'),null);assert.equal($('[data-ct-relay-main],[data-ct-relay-side],[data-ct-relay-mirror],[data-ct-relay-head],[data-ct-relay-title]'),null);
 assert.equal($('[data-ct-relay-page]'),null);
 click('#mode');assert.equal(d.querySelectorAll('.ctr-top').length,1);
 }
 if(errors.length)throw errors[0];console.log('OK: launch, commands, sidebar, compose, pin, missing target, small window, cleanup × 2');
})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exitCode=1}).finally(()=>w.close());
