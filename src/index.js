import './theme.css';
import {actions, applicationMenu, menuSlot, menuTargets, invokeMenu, currentView, resolve, invoke, sections as englishSections, pageAttributes, progressAttributes, projectBranches, directoryModel, projectPager, activeProject, trackReplies, trackProgress, progressMemory} from './adapter.js';

const brandName='INTERLINK PROTOCOL';
const languageKey='ct-relay.language.v1';
function clientLanguage(){
  const menu=applicationMenu(document);
  for(const item of menu?.querySelectorAll('button,[role=menuitem]')||[]){
    const name=(item.getAttribute('aria-label')||item.textContent).replace(/&|\(&?[FEVH]\)/gi,'').trim();
    if(/^(文件|编辑|视图|帮助)$/.test(name))return 'zh';
    if(/^(file|edit|view|help)$/i.test(name))return 'en';
  }
  return /^en\b/i.test(document.documentElement.lang||navigator.language)?'en':'zh';
}
const effectsKey='ct-relay.crt.v1';
export function activate({root,onCleanup}){
  if(!root || window.top!==window.self)return;
  const options={menus:true,compact:false,nav:true,directory:true,tree:true,tools:true,footer:true,clock:true};
  options.crt=true;
  try{options.crt=localStorage.getItem(effectsKey)!=='off'}catch{}
  let choice='auto',dispose;
  try{choice=localStorage.getItem(languageKey)||'auto'}catch{}
  if(!['zh','en'].includes(choice))choice='auto';
  function render(){
    const lang=choice==='auto'?clientLanguage():choice;
    dispose=mount(root,options,lang,choice,changeLanguage,!!dispose);
  }
  function changeLanguage(next){
    if(choice===next)return;
    choice=next;
    try{localStorage.setItem(languageKey,choice)}catch{}
    dispose();
    render();
  }
  render();
  onCleanup(()=>dispose());
}

// Bind strings to one shell instance. Never translate host or conversation text.
function mount(root,options,lang,choice,changeLanguage,remount){
const t=(zh,en)=>lang==='en'?en:zh;
const sections=t({chat:'会话记录',new:'新建会话',projects:'项目',schedule:'定时任务',plugins:'插件',
  sites:'站点',search:'搜索',review:'审查',files:'资料空间',skills:'技能',settings:'设置',other:'工作区'},englishSections);
// Limit this exclusion to the independent left navigation. The command
// list and FILE menu still resolve their own native actions.
const hiddenNav=new Set(['files','review','more']);
const legends=[
  ['Ctrl+N',t('新会话','New chat')],['Ctrl+F',t('会话内查找','Find')],['Ctrl+K',t('命令菜单','Commands')],
  ['Ctrl+Alt+A',t('下个待处理','Next')],['Ctrl+Shift+M',t('选择模型','Model')],['Ctrl+P',t('查找文件','Files')],
  ['Ctrl+'+String.fromCharCode(96),t('终端','Terminal')],['Ctrl+Shift+G',t('审查变更','Review')],['Ctrl+,',t('设置','Settings')]
];
const symbol='M0 0H22L15 8H0ZM0 12H12L5 20L12 28H0V24L-3 20L0 16ZM0 32H15L22 40H0Z M58 0H36L43 8H58ZM58 12H46L53 20L46 28H58V24L61 20L58 16ZM58 32H43L36 40H58Z M16 20L29 4L42 20L29 36Z M23.5 20L29 27L34.5 20L29 13Z';
function elem(tag,cls,text){
  const el=document.createElement(tag);
  el.className=cls;
  if(text)el.textContent=text;
  return el;
}
// The shell owns its grid. The two transparent cells are viewports for the
// host: React nodes, editors, tab content and their focus never change parent.
function shellGrid({left,right,start,end,side,main,inset,bottom,nav,strip}){
  const edge=3, gap=8, stop=end-bottom;
  const split=side?side.right-left-inset-gap/2:0;
  const x=left+inset, width=right-inset-x;
  const mainX=side?main.left+gap/2:x;
  const pad=(key,r,from,to,reserve)=>{
    const values=[start+edge+reserve-r.top,r.right-to+edge,r.bottom-stop+edge,from+edge-r.left];
    return '[data-ct-relay-'+key+']{padding:'+values.map(n=>Math.max(0,n)+'px').join(' ')+'!important}';
  };
  return {
    css:pad('main',main,mainX,right-inset,strip)+(side?pad('side',side,x,x+split,nav):''),
    grid:'left:'+x+'px;top:'+start+'px;width:'+width+'px;height:'+(end-start)+'px;'+
      '--rl-side:'+split+'px;--rl-gap:'+(mainX-x-split)+'px;--rl-foot-space:'+bottom+'px;'+
      '--rl-nav:'+nav+'px;--rl-edge:'+edge+'px;--rl-inset-x:'+inset+'px'
  };
}
const taskLabels={run:t('执行中','Running'),ask:t('待确认','Waiting'),done:t('已完成','Done'),pause:t('已暂停','Paused'),queue:t('排队中','Queued'),fail:t('未成功','Failed'),unknown:t('状态未知','Unknown'),pending:t('未开始','Pending')};
const taskIcons={
  run:'M4 4L12 12L4 20M13 4L21 12L13 20',ask:'M12 2L22 12L12 22L2 12ZM12 7V12M12 16V17',
  done:'M3 12L9 18L21 5',pause:'M3 3H21V21H3ZM9 8V16M15 8V16',
  queue:'M12 2A10 10 0 1 1 11.99 2M12 6V12L16 14',pending:'M5 5H19V19H5Z',
  fail:'M4 4H20V20H4ZM9 9L15 15M15 9L9 15',unknown:'M6 12H18'
};
function taskIcon(state){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',taskIcons[state]);svg.append(path);return svg;
}
function taskMeter({total,done}){
  const bar=elem('span','ctr-meter');
  const segments=Math.min(total,10);
  for(let i=0;i<segments;i++){
    const cell=elem('i','');
    if((i+1)*total<=done*segments)cell.className='ctr-filled';
    bar.append(cell);
  }
  return bar;
}
function taskLabel(state){
  const label=elem('span','ctr-status-label');
  label.dataset.status=state;label.append(taskIcon(state));
  if(state!=='unknown')label.append(elem('span','',taskLabels[state]));
  return label;
}
function projectPanel(onNative){
  const box=elem('section','ctr-directory'),cap=elem('div','ctr-cap');
  box.setAttribute('aria-label',t('项目与会话','Projects and chats'));
  const native=elem('button','ctr-native',t('原生 ↗','Native ↗'));
  native.title=t('切回 Codex 列表，管理项目与会话','Manage projects and chats in the Codex sidebar');
  native.onclick=onNative;
  cap.append(elem('b','','02'),elem('strong','',t('项目列表','PROJECTS')),native);
  const query=elem('input','ctr-query'),list=elem('div','ctr-list');
  query.type='search';query.placeholder=t('筛选当前项目与会话','Filter projects and chats');query.setAttribute('aria-label',query.placeholder);
  box.append(cap,query,list);
  const folded=new WeakSet(),visible=new Map();
  const tip=elem('section','ctr-task-tip');
  tip.hidden=true;tip.id='ctr-task-tooltip';tip.setAttribute('role','tooltip');
  let model=null,signature='',hover=null;
  function dismiss(){
    hover?.removeAttribute('aria-describedby');hover=null;
    tip.hidden=true;tip.replaceChildren();
  }
  function describe(link){
    if(hover!==link)dismiss();
    hover=link;link.setAttribute('aria-describedby',tip.id);
    const {state,steps,done,total,cached}=link.progress;
    const header=elem('header','',t('任务进度','TASK PROGRESS'));
    header.append(elem('small','',(cached?t('上次记录 · ','Last seen · '):'')+(total?t('已完成 ','Done ')+done+' / '+total:t('会话状态','Chat status'))));
    const title=elem('div','ctr-task-heading');
    title.append(elem('b','',link.firstElementChild.textContent),taskLabel(state));
    tip.dataset.status=state;tip.toggleAttribute('data-previous',cached==='all');tip.replaceChildren(header,title);
    if(cached)tip.append(elem('p','',cached==='steps'?t('状态来自侧栏，步骤为上次记录。','Status from the sidebar. Steps are from your last visit.'):t('上次查看时的状态，打开会话可核对最新进展。','Open this chat to check for updates since your last visit.')));
    if(total)tip.append(taskMeter(link.progress));
    const limit=Math.max(1,Math.floor((innerHeight-(cached?240:170))/32));
    const current=steps.findIndex(step=>step.state!=='done');
    const offset=Math.max(0,Math.min(steps.length-limit,current-2));
    for(const step of steps.slice(offset,offset+limit)){
      const item=elem('div','ctr-step');
      item.dataset.status=step.state;
      item.append(taskIcon(step.state),elem('span','',step.title));
      if(!['done','pending'].includes(step.state))item.append(elem('small','',taskLabels[step.state]));
      tip.append(item);
    }
    if(steps.length>limit)tip.append(elem('p','',t('显示第 ','Steps ')+(offset+1)+'–'+(offset+limit)+t(' 步，共 ',' of ')+total+t(' 步','')));
    if(!cached&&!steps.length)tip.append(elem('p','',total?t('客户端只提供了完成数量。','Only the completion count is available.'):state==='unknown'?t('客户端未提供当前任务状态。','No task status available.'):
      state==='ask'?t('打开会话，查看需要回复或批准的请求。','Open this chat to reply or approve.'):state==='done'?t('本轮任务已结束。','This turn is complete.'):t('当前没有可读取的步骤清单。','No steps available.')));
    tip.hidden=false;
    const r=link.getBoundingClientRect(),y=r.top+r.height/2;
    const top=Math.max(8,Math.min(y-90,innerHeight-tip.offsetHeight-8));
    tip.style.top=top+'px';tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,r.right+18))+'px';
    tip.style.setProperty('--ctr-at',Math.max(12,Math.min(tip.offsetHeight-12,y-top-2))+'px');
  }
  function progress(link,row){
    const data=row.progress,key=JSON.stringify(data);
    if(link.progressKey===key)return;
    link.progressKey=key;link.progress=data;
    const {state,done,total,cached}=data,mark=link.lastElementChild;
    mark.dataset.status=state;mark.replaceChildren();
    mark.toggleAttribute('data-previous',cached==='all');
    if(cached)mark.append(elem('small','ctr-previous',t('上次','Last')));
    const count=total?done+'/'+total:'';
    if(total&&state!=='done')mark.append(taskMeter(data),elem('span','ctr-count',count));
    mark.append(taskLabel(state));
    link.setAttribute('aria-label',[row.title,cached==='all'?t('上次状态','Last status'):'',taskLabels[state],cached==='steps'?t('上次进度','Last progress'):'',count].filter(Boolean).join(t('，',', ')));
    if(hover===link)describe(link);
  }
  list.onscroll=()=>{
    dismiss();
    // Let lazy sections in the parked native list follow the user's scroll.
    if(!model||query.value.trim())return;
    const host=model.scroll,range=list.scrollHeight-list.clientHeight;
    const nativeRange=host.scrollHeight-host.clientHeight;
    if(range>0&&nativeRange>0)host.scrollTop=Math.round(nativeRange*list.scrollTop/range);
  };
  const escape=e=>{if(e.key==='Escape'&&hover)dismiss()};
  window.addEventListener('keydown',escape,true);
  window.addEventListener('resize',dismiss);
  window.addEventListener('blur',dismiss);
  function render(){
    if(!model)return;
    dismiss();visible.clear();
    const term=query.value.trim().toLowerCase();
    const fragment=document.createDocumentFragment();
    const focused=list.contains(document.activeElement)?document.activeElement.dataset.key:null;
    const scroll=list.scrollTop;
    function appendSectionPager(g,i){
      const pager=g.sectionPager;
      if(!pager||(term&&pager.less))return;
      const button=elem('button','ctr-project-pager',pager.less?t('− 收起项目','− Show fewer projects'):t('+ 展开更多项目','+ Show more projects'));
      button.type='button';button.dataset.key='s'+i;
      button.setAttribute('aria-expanded',String(pager.less));
      button.onclick=()=>{
        const live=projectPager(pager.list,true);
        if(model?.scroll.contains(pager.list)&&live?.target===pager.target&&live.less===pager.less)live.target.click();
      };
      fragment.append(button);
    }
    for(const [i,g] of model.groups.entries()){
      const rows=!term||g.label.toLowerCase().includes(term)?g.rows:g.rows.filter(r=>r.title.toLowerCase().includes(term));
      if(term&&!rows.length&&!g.label.toLowerCase().includes(term)){appendSectionPager(g,i);continue}
      const closed=g.collapsed||(!term&&folded.has(g.head));
      const group=elem('div','ctr-folder');
      const btn=elem('button','ctr-group');
      btn.append(elem('span','',g.label),elem('small','',closed?'+':String(rows.length).padStart(2,'0')));
      btn.dataset.key='g'+i;btn.title=g.label;
      btn.setAttribute('aria-expanded',String(!closed));
      btn.onclick=()=>{
        if(g.collapsed||!g.rows.length){
          if(g.toggle?.isConnected&&!g.toggle.disabled)g.toggle.click();else onNative();
          return;
        }
        if(term)query.value='';
        if(closed)folded.delete(g.head);else folded.add(g.head);
        render();
      };
      group.append(btn);
      if(!closed)for(const [j,row] of rows.entries()){
        const link=elem('button','ctr-thread'),label=elem('span','ctr-thread-title',row.title);
        const mark=elem('span','ctr-progress');
        label.title=row.title;link.dataset.key='t'+i+'-'+j;
        link.append(label,mark);visible.set(row.target,link);progress(link,row);
        mark.onmouseenter=()=>describe(link);mark.onmouseleave=dismiss;
        link.onfocus=()=>{if(link.matches(':focus-visible'))describe(link)};
        link.onblur=dismiss;
        if(row.current)link.setAttribute('aria-current','page');
        link.onclick=()=>{
          dismiss();
          if(row.target.isConnected&&model?.scroll.contains(row.target)&&!row.target.closest('[hidden],[inert],[aria-disabled=true]'))row.target.click();
          else onNative();
        };
        group.append(link);
      }
      if(!closed&&g.pager&&(!term||g.label.toLowerCase().includes(term))){
        const {target,list:source,less,expanded}=g.pager;
        const more=elem('button','ctr-pager',less?t('− 收起会话','− Show less'):t('+ 展开更多会话','+ Show more'));
        more.type='button';more.dataset.key='p'+i;
        more.setAttribute('aria-expanded',String(expanded));
        more.onclick=()=>{
          const live=projectPager(source);
          if(!target.isConnected||!model?.scroll.contains(source)||source.dataset.appActionSidebarProjectListId!==g.head.dataset.appActionSidebarProjectId||
             live?.target!==target||live.less!==less||live.expanded!==expanded)return;
          target.click();
        };
        group.append(more);
      }
      fragment.append(group);
      appendSectionPager(g,i);
    }
    if(!fragment.childElementCount)fragment.append(elem('p','ctr-empty',t('未找到匹配项','No matches')));
    list.replaceChildren(fragment);list.scrollTop=scroll;
    if(focused)list.querySelector('[data-key="'+focused+'"]')?.focus({preventScroll:true});
  }
  query.oninput=()=>{list.scrollTop=0;render()};
  query.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();list.querySelector('.ctr-thread')?.click()}
    if(e.key==='Escape'){e.stopPropagation();query.value='';render()}
  };
  return {box,tip,dispose(){
    window.removeEventListener('keydown',escape,true);
    window.removeEventListener('resize',dismiss);
    window.removeEventListener('blur',dismiss);
  },resetFilter(){query.value='';render();query.focus()},update(value){
    box.hidden=!value;
    if(!value){if(model){dismiss();visible.clear();list.replaceChildren();query.value='';model=null;signature=''}return}
    const key=JSON.stringify(value.groups.map(g=>[g.label,g.collapsed,g.sectionPager?.less,g.pager?.less,g.pager?.expanded,g.rows.map(r=>[r.title,r.current])]));
    const same=key===signature&&model?.scroll===value.scroll&&value.groups.every((g,i)=>
      g.head===model.groups[i].head&&g.toggle===model.groups[i].toggle&&g.sectionPager?.target===model.groups[i].sectionPager?.target&&
      g.pager?.target===model.groups[i].pager?.target&&g.rows.every((r,j)=>r.target===model.groups[i].rows[j].target));
    model=value;signature=key;
    if(!same)render();
    else for(const group of model.groups)for(const row of group.rows){
      const link=visible.get(row.target);
      if(link)progress(link,row);
    }
  }};
}
const palettes=[
  ['amber','琥珀','AMBER'],['green','磷光绿','PHOSPHOR'],
  ['blue','钴蓝','COBALT'],['white','银白','SILVER']
];
const paletteKey='ct-relay.palette.v1';
function palettePicker(wrapper,replay){
  const group=elem('div','ctr-palettes');
  group.setAttribute('role','group');group.setAttribute('aria-label',t('终端配色','Color theme'));
  function select(id){
    const [key]=palettes.find(p=>p[0]===id)||palettes[0];
    wrapper.dataset.palette=key;
    for(const b of group.children)b.setAttribute('aria-pressed',String(b.dataset.color===key));
  }
  for(const [id,label,name] of palettes){
    const b=elem('button','ctr-swatch',t(label,name));
    b.type='button';b.dataset.color=id;
    b.onclick=()=>{
      if(wrapper.dataset.palette===id)return;
      select(id);
      replay();
      try{localStorage.setItem(paletteKey,id)}catch{/* Session-only if storage is unavailable. */}
    };
    group.append(b);
  }
  let saved;
  try{saved=localStorage.getItem(paletteKey)}catch{/* Use amber. */}
  select(saved);
  return group;
}
function statusToggle(name,label){
  const button=elem('button','ctr-switch '+name,label),state=elem('b','');
  button.type='button';
  button.setAttribute('aria-label',label);
  button.append(state);
  function set(on){
    button.setAttribute('aria-pressed',String(on));
    state.textContent=on?t('开','ON'):t('关','OFF');
  }
  return {button,set};
}
function effectsToggle(wrapper){
  const {button,set}=statusToggle('ctr-effects',t('辉光与扫描线','Glow + scanlines'));
  function update(){
    wrapper.toggleAttribute('data-crt',options.crt);
    set(options.crt);
  }
  button.onclick=()=>{
    options.crt=!options.crt;
    update();
    try{localStorage.setItem(effectsKey,options.crt?'on':'off')}catch{/* Keep the in-memory setting. */}
  };
  update();
  return button;
}
function controls(brand,options,refresh,replay,boot){
  const trigger=elem('button','ctr-config'),panel=elem('section','ctr-options');
  trigger.type='button';trigger.title=t('RELAY 06 · 布局设置','RELAY 06 · Layout');
  trigger.setAttribute('aria-label',trigger.title);trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-expanded','false');
  trigger.append(...brand.childNodes);brand.append(trigger);
  panel.setAttribute('popover','auto');panel.setAttribute('role','dialog');
  panel.setAttribute('aria-label',t('RELAY 布局设置','RELAY layout'));
  const cap=elem('div','ctr-options-title',t('06  /  布局','06  /  LAYOUT'));
  const close=elem('button','','×');close.type='button';close.setAttribute('aria-label',t('关闭','Close'));
  close.onclick=()=>panel.hidePopover();cap.append(close);panel.append(cap);
  const language=elem('label','ctr-language',t('界面语言','Language'));
  const select=elem('select','');
  for(const [value,name] of [['auto',t('跟随客户端','Automatic')],['zh',t('中文','Chinese')],['en',t('英文','English')]]){
    const option=elem('option','',name);option.value=value;select.append(option);
  }
  select.value=choice;
  select.onchange=()=>changeLanguage(select.value);
  language.append(select);panel.append(language);
  for(const [key,label] of Object.entries({menus:t('独立顶部菜单','Custom menu bar'),compact:t('紧凑布局','Compact layout'),nav:t('独立导航','Custom navigation'),directory:t('独立项目列表','Custom project list'),tree:t('项目树连线','Project tree lines'),tools:t('代码与 Git 面板配色','Code and Git colors'),footer:t('底部快捷键','Shortcut bar'),clock:t('顶栏时钟','Clock')})){
    const row=elem('label','',label),box=elem('input','');
    box.type='checkbox';box.checked=options[key];box.name=key;
    box.onchange=()=>{options[key]=box.checked;refresh()};
    row.prepend(box);panel.append(row);
  }
  const play=elem('button','ctr-replay',t('重播分层闪现','Replay layer reveal'));
  play.type='button';
  play.onclick=()=>{panel.hidePopover();replay()};
  const startup=elem('button','ctr-boot-replay',t('重播开机动画','Replay Interlink startup'));
  startup.type='button';
  startup.onclick=()=>{panel.hidePopover();boot()};
  panel.append(startup,play,elem('small','',t('布局选项仅本次加载有效','Layout resets on reload')));
  trigger.onclick=()=>{
    const rect=brand.getBoundingClientRect();
    panel.style.top=rect.bottom+6+'px';panel.style.left=Math.max(8,rect.left)+'px';
    panel.togglePopover();
  };
  panel.ontoggle=()=>trigger.setAttribute('aria-expanded',String(panel.matches(':popover-open')));
  return panel;
}
function bars(){
  const top=elem('nav','ctr-top'),foot=elem('footer','ctr-foot');
  top.setAttribute('aria-label',t('RELAY 顶栏','RELAY toolbar'));
  const brand=elem('div','ctr-brand');
  const ns='http://www.w3.org/2000/svg',logo=document.createElementNS(ns,'svg'),mark=document.createElementNS(ns,'path');
  logo.setAttribute('viewBox','-3 0 64 40');logo.setAttribute('aria-hidden','true');
  mark.setAttribute('d',symbol);mark.setAttribute('fill-rule','evenodd');logo.append(mark);
  brand.append(logo,elem('strong','',brandName));top.append(brand);
  const nav=elem('nav','ctr-nav'),cap=elem('div','ctr-cap'),pins=elem('button','ctr-pins',t('置顶','Pins'));
  nav.setAttribute('aria-label',t('工作区导航','Workspace navigation'));
  cap.append(elem('b','','01'),elem('strong','',t('工作区导航','NAVIGATION')),pins);nav.append(cap);
  const paths=['M11 4H3V21H20V13M8 16L9 12L18 3L21 6L12 15ZM16 5L19 8', 'M2 5H10L13 8H22V20H2Z','M3 5H21V21H3ZM7 2V8M17 2V8M3 11H21M7 15H10M14 15H17','M3 5H9V3A3 3 0 0 1 15 3V5H20V10H21A3 3 0 0 1 21 16H20V21H3V15H5A3 3 0 0 0 5 9H3Z','M2 12A10 10 0 1 0 22 12A10 10 0 1 0 2 12M2 12H22M12 2Q2 12 12 22Q22 12 12 2'];
  paths.push('M3 3H9V21H3ZM9 3H14V21H9ZM15 5L19 4L23 20L19 21Z','M6 8A3 3 0 1 1 6 2A3 3 0 1 1 6 8M6 8V21M11 6H15Q19 6 19 11V16M19 22A3 3 0 1 1 19 16A3 3 0 1 1 19 22','M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z');
  const buttons=actions.map(([id,en,zh],i)=>{
    const btn=elem('button','ctr-button');
    btn.type='button';btn.dataset.action=id;btn.setAttribute('aria-label',t(zh,en));
    if(id==='commands')btn.append(elem('i','ctr-search'),elem('span','',t(zh,en)),elem('kbd','','[CTRL+K]'));
    else {
      const icon=document.createElementNS(ns,'svg'),shape=document.createElementNS(ns,'path');
      icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
      shape.setAttribute('d',paths[i]);icon.append(shape);
      btn.append(icon,elem('strong','',t(zh,en)));
    }
    (id==='commands'?top:nav).append(btn);
    return btn;
  });
  const keys=elem('div','ctr-keys');
  for(const [key,name] of legends){
    const cell=elem('div','ctr-key');
    cell.append(elem('kbd','',key.toUpperCase()),elem('span','',name));
    keys.append(cell);
  }
  const info=elem('div','ctr-info');
  info.append(elem('span','','RELAY  /  06'),elem('span','',t('WINDOWS   │   默认快捷键','WINDOWS   │   DEFAULT SHORTCUTS')),elem('span','',t('传输结束','END OF TRANSMISSION')));
  foot.append(keys,info);
  const clock=elem('time','ctr-clock');top.append(clock);
  return {top,foot,buttons,nav,pins,clock,brand};
}
const tag=key=>'data-ct-relay-'+key;
function active(target){
  return target?.matches('[aria-current=page],[aria-selected=true],[data-state=active]');
}
// No text, identifiers or HTML leave the page. The footer exposes only geometry.
function inspect(view,wrapper){
  const feed=view?.transcript;
  if(!feed)return 'RELAY / '+(sections[view?.kind]||t('工作区','WORKSPACE'));
  const report=['RELAY / 01  ·  '+Math.round(feed.getBoundingClientRect().width)+' px'];
  for(const [role,selector] of [
    [t('用户','USER'),'[data-user-message-bubble][data-user-message-has-prompt=true],[data-message-author-role=user],[data-message-role=user]'],
    [t('助手','CODEX'),'[data-ct-relay-reply=lead],[data-ct-relay-reply=latest]']
  ]){
    const row=feed.querySelector(selector);
    if(!row){report.push(role+t(' · 未发现样本',' · No sample'));continue}
    const label=getComputedStyle(row,'::before'),style=getComputedStyle(row);
    report.push(role+' · '+(label.content.includes(role)?label.position:t('缺少标签','Missing label'))+t(' · 字号 ',' · Font size ')+style.fontSize+t(' · 缩进 ',' · Indent ')+style.paddingInlineStart);
  }
  const input=view.main.querySelector('[data-composer-body],[data-codex-composer-root]');
  const footer=wrapper.querySelector('.ctr-foot');
  report.push(t('输入区 · ','Composer · ')+(!input?t('未识别','Not found'):input.getBoundingClientRect().bottom>footer.getBoundingClientRect().top?t('检查底栏遮挡','Check footer overlap'):t('未与底栏重叠','Clear of footer')));
  return report.join('\n');
}
// The catalog owns the labels and grouping. No native dropdown is scraped.
const catalog=[
  ['FILE','文件',[
    ['new',t('新建会话','New chat'),'Ctrl+N'],['openProject',t('打开项目','Open project')],['projects',t('项目列表','Projects')],
    ['filter',t('筛选项目与会话','Filter projects and chats')],['searchThreads',t('搜索会话','Search chats')],null,['files',t('资料空间','Library')]]],
  ['EDIT','编辑',[
    ['undo',t('撤销','Undo'),'Ctrl+Z'],['redo',t('重做','Redo'),'Ctrl+Y'],null,['cut',t('剪切','Cut'),'Ctrl+X'],
    ['copy',t('复制','Copy'),'Ctrl+C'],['paste',t('粘贴','Paste'),'Ctrl+V'],null,['selectAll',t('全选','Select all'),'Ctrl+A']]],
  ['VIEW','视图',[
    ['compact',t('紧凑布局','Compact layout')],['nav',t('独立导航','Custom navigation')],['directory',t('独立项目列表','Custom project list')],['tree',t('项目树连线','Project tree lines')],
    null,['footer',t('底部快捷键','Shortcut bar')],['clock',t('顶栏时钟','Clock')]]],
  ['HELP','帮助',[
    ['keys',t('快捷键速查','Keyboard shortcuts')],['about',t('关于 RELAY','About RELAY')]]]
];
// Keep secondary actions available in the local command list.
const commandList=[
  ...catalog.flatMap(([, ,items])=>[...items,null]),
  ['model',t('选择模型','Model')],['reasoning',t('推理等级','Reasoning effort')],['permissions',t('访问权限','Permissions')],null,
  ['review',t('代码审查','Code review')],['schedule',t('定时任务','Scheduled tasks')],['plugins',t('插件','Plugins')],null,
  ['layout',t('布局设置','Layout')],['tools',t('代码与 Git 面板配色','Code and Git colors')],null,['native',t('切回原生菜单','Use native menu')]
];

function applicationBar({wrapper,top,panel,options,directory,buttons}){
  const strip=elem('div','ctr-menubar'),popup=elem('div','ctr-dropdown');
  strip.setAttribute('role','menubar');strip.setAttribute('aria-label',t('应用菜单','Application menu'));
  popup.setAttribute('popover','manual');popup.id='ctr-app-menu';
  wrapper.append(popup);top.querySelector('[data-action=commands]').before(strip);
  const abort=new AbortController(),signal=abort.signal;
  const feedback=elem('div','ctr-feedback');
  feedback.setAttribute('role','status');wrapper.append(feedback);
  let anchor=null,editor=null,timeout;
  function notice(message){
    if(signal.aborted)return;
    clearTimeout(timeout);
    feedback.style.top=(top.getBoundingClientRect().bottom+4)+'px';
    feedback.textContent=message;
    timeout=setTimeout(()=>feedback.textContent='',3200);
  }
  const editing=new Set(['undo','redo','cut','copy','paste','selectAll']);
  const focus=el=>el?.focus({preventScroll:true});
  function remember(){
    const active=document.activeElement;
    editor=active?.matches('textarea,input[type=text],input[type=search],[contenteditable=true]')&&
      active.closest('[data-ct-relay-main],.ctr-directory')&&!active.disabled&&!active.readOnly?active:null;
  }
  function close(restore=false){
    const last=anchor;anchor=null;editor=null;
    last?.setAttribute('aria-expanded','false');
    if(popup.hidePopover&&popup.matches(':popover-open'))popup.hidePopover();
    popup.replaceChildren();
    if(restore)focus(last);
  }
  function place(){
    const r=anchor.getBoundingClientRect(),margin=8;
    popup.style.top=Math.round(top.getBoundingClientRect().bottom+3)+'px';
    popup.style.left=Math.max(margin,Math.min(r.left,innerWidth-popup.offsetWidth-margin))+'px';
  }
  function info(id){
    popup.setAttribute('role','dialog');
    const cap=elem('div','ctr-dropdown-title',id==='keys'?t('WINDOWS  /  默认快捷键','WINDOWS  /  DEFAULT SHORTCUTS'):'RELAY  /  06');
    const dismiss=elem('button','ctr-dismiss','×');
    dismiss.setAttribute('aria-label',t('关闭','Close'));dismiss.onclick=()=>close(true);
    cap.append(dismiss);popup.replaceChildren(cap);
    if(id==='keys')for(const [key,title] of legends){
      const row=elem('div','ctr-ref',title);row.append(elem('kbd','',key));popup.append(row);
    }else{
      popup.append(elem('p','',brandName+' · '+palettes.find(p=>p[0]===wrapper.dataset.palette)[t(1,2)]),
        elem('p','',t('点击左上角铭牌可调整布局。取消勾选“独立顶部菜单”即可切回原生菜单。','Click the upper-left nameplate for layout settings. Turn off Custom menu bar to restore the native menu.')),
        elem('p','',t('方向键切换菜单，Enter 执行，Esc 关闭。','Use arrow keys to navigate, Enter to select and Esc to close.')));
    }
    place();focus(dismiss);
  }
  function availability(id,targets){
    if(id in options||['layout','native','keys','about'].includes(id))return true;
    if(id==='filter')return !directory.box.hidden;
    if(id==='projects'&&!directory.box.hidden)return true;
    if(editing.has(id)){
      if(id==='copy'&&window.getSelection()?.isCollapsed===false)return true;
      return !!editor?.isConnected;
    }
    return targets.has(id);
  }
  async function run(id){
    if(id==='keys'||id==='about'){info(id);return}
    const field=editor;
    close();
    if(id==='layout'){top.querySelector('.ctr-config').click();return}
    if(id==='native'||id in options){
      panel.querySelector('input[name='+(id==='native'?'menus':id)+']').click();return;
    }
    if(id==='filter'){focus(directory.box.querySelector('input'));return}
    if(editing.has(id)){
      if(field){
        if(!field.isConnected||field.disabled||field.readOnly)return;
        focus(field);
        if(field!==document.activeElement)return;
      }else if(id!=='copy')return;
      try{
        if(id==='paste'){
          const text=await navigator.clipboard.readText();
          if(signal.aborted||field!==document.activeElement||!field.isConnected||!text)return;
          if(document.execCommand('insertText',false,text))return;
        }else if(document.execCommand(id))return;
      }catch{/* Browser policy can deny clipboard access. */}
      notice(id==='paste'?t('无法粘贴，请在输入框按 Ctrl+V','Press Ctrl+V in the editor to paste.'):t('当前操作不可用，请尝试系统快捷键','Action unavailable. Try the keyboard shortcut.'));
      return;
    }
    const button=buttons.find(btn=>!btn.hidden&&btn.dataset.action===id);
    if(button&&!button.disabled)button.click();
    else if(!invokeMenu(id,document))notice(t('当前页面已没有此入口，请重新打开菜单','Action no longer available. Reopen the menu.'));
  }
  const enabled=()=>[...popup.querySelectorAll('button:not(:disabled)')];
  function open(button,keyboard=false){
    feedback.textContent='';
    if(!anchor)remember();
    anchor?.setAttribute('aria-expanded','false');anchor=button;
    const group=catalog[Number(button.dataset.menuIndex)],targets=menuTargets(document);
    const entries=group?group[2]:commandList;
    popup.setAttribute('role','menu');popup.setAttribute('aria-label',button.getAttribute('aria-label'));
    popup.replaceChildren();
    for(const entry of entries){
      if(!entry){popup.append(elem('hr',''));continue}
      const [id,title,hint]=entry,check=id in options;
      const item=elem('button','ctr-entry');
      item.type='button';item.dataset.command=id;item.tabIndex=-1;
      item.setAttribute('role',check?'menuitemcheckbox':'menuitem');
      if(check)item.setAttribute('aria-checked',String(options[id]));
      item.disabled=!availability(id,targets);
      item.append(elem('i','',check&&options[id]?'✓':''),elem('span','',title));
      if(hint)item.append(elem('kbd','',hint));
      if(item.disabled)item.title=editing.has(id)?t('先聚焦编辑器或使用系统快捷键','Focus an editor or use the keyboard shortcut'):t('当前视图未提供此操作','Unavailable in this view');
      item.onclick=()=>run(id);popup.append(item);
    }
    anchor.setAttribute('aria-expanded','true');
    if(!popup.matches(':popover-open'))popup.showPopover();
    place();if(keyboard)focus(enabled()[0]||button);
  }
  const tabs=catalog.map(([en,zh],i)=>{
    const tab=elem('button','ctr-tab');
    tab.type='button';tab.dataset.menuIndex=i;tab.tabIndex=i?-1:0;
    tab.append(elem('strong','',t(zh,en)));
    tab.setAttribute('role','menuitem');tab.setAttribute('aria-label',t(zh,en));
    tab.setAttribute('aria-haspopup','menu');tab.setAttribute('aria-controls',popup.id);
    tab.setAttribute('aria-expanded','false');
    tab.onclick=e=>anchor===tab?close():open(tab,!e.detail);
    tab.onpointerenter=()=>{if(anchor&&anchor!==tab&&popup.getAttribute('role')==='menu')open(tab)};
    strip.append(tab);return tab;
  });
  // Preserve the host editor selection when using the mouse.
  for(const region of [strip,popup])region.onmousedown=e=>{if(e.button===0)e.preventDefault()};
  top.querySelector('[data-action=commands]').onmousedown=e=>{
    if(e.button===0&&options.menus&&!resolve(currentView(document)).has('commands'))e.preventDefault();
  };
  document.addEventListener('pointerdown',e=>{
    if(anchor&&!strip.contains(e.target)&&!popup.contains(e.target))close();
  },{capture:true,signal});
  document.addEventListener('keydown',e=>{
    if(e.isComposing||(!anchor&&!strip.contains(e.target)))return;
    if(e.key==='Tab'){close();return}
    if(e.key==='Escape'&&anchor){e.preventDefault();e.stopPropagation();close(true);return}
    if(e.ctrlKey||e.altKey||e.metaKey||anchor&&popup.getAttribute('role')!=='menu')return;
    const i=tabs.indexOf(anchor||e.target);
    if(['ArrowRight','ArrowLeft'].includes(e.key)){
      const next=tabs[(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
      tabs.forEach(tab=>tab.tabIndex=tab===next?0:-1);
      if(anchor)open(next,true);else focus(next);
    }else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      if(!anchor)open(tabs[i]);
      const items=enabled(),j=items.indexOf(document.activeElement);
      focus(items[e.key==='Home'?0:e.key==='End'?items.length-1:e.key==='ArrowUp'?(j<0?items.length-1:(j+items.length-1)%items.length):(j+1)%items.length]);
    }else if(anchor&&e.key==='Enter'&&!popup.contains(e.target)){enabled()[0]?.click()}
    else return;
    e.stopPropagation();e.preventDefault();
  },{capture:true,signal});
  window.addEventListener('blur',()=>close(),{signal});
  window.addEventListener('resize',()=>close(),{signal});
  return {
    close,dispose(){abort.abort();clearTimeout(timeout);close()},
    commands(button){open(button,true)},
    update(show,space,used){
      if(!show&&anchor)close();
      strip.hidden=!show;
      strip.dataset.size=space>=420?'wide':space>=298?'medium':'small';
      strip.style.marginLeft=used+'px';
      strip.style.width=Math.min(496,space)+'px';
    }
  };
}
// Interlink 687322. The seeded field and glyph atlas live only for the boot sequence.
function inkBoot(wrapper,done){
  const canvas=elem('canvas','ctr-ink-boot'),c=canvas.getContext('2d');
  canvas.setAttribute('aria-hidden','true');
  const theme=Math.max(0,['amber','green','blue','white'].indexOf(wrapper.dataset.palette));
  const LIT=3000,HOLD=800,FPS=12;
  let w,h;
  const field=(()=>{
  const PI=Math.PI, TAU=PI*2, {sin,cos,abs,exp,sqrt,floor,min,max,pow}=Math;
  let seed,number,maps,vortices;
  
  function between(a,b){return a+(b-a)*rand()}
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  function sat(x){return min(1,max(0,x))}
  function smooth(x){x=sat(x);return x*x*(3-2*x)}
  function canvas(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
  // Build a half-print from several curved wet strokes, tributaries and voids.
  function blot(){
   const c=canvas(800,1000),g=c.getContext('2d');
   g.translate(0,500);
   function dab(x,y,rx,ry,angle,tone){
    g.fillStyle='rgb('+tone+','+tone+','+tone+')';
    g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);g.fill()
   }
   const wide=between(.63,1.05), tilt=between(-1,1);
   const arms=3+floor(rand()*5),width=between(32,74);
   const holes=[];
   for(let i=0;i<arms;i++){
    const t=i/(arms-1),a=(t-.5)*2.68+between(-.23,.23);
    const x=wide*(i===floor(arms/2)?between(460,620):between(275,635))*cos(a);
    const y=between(285,410)*sin(a)+tilt*x*.21;
    const root=between(-105,105),offset=between(-170,170),bend=between(-240,240);
    const size=width*between(.58,1.38),tone=between(110,220);
    const point=u=>[x*u+offset*sin(PI*u),root*(1-u)+y*u+bend*sin(PI*u)];
    const freq=between(5,16),phase=between(0,TAU);
    for(let j=0;j<=65;j++){
     const u=j/65,[px,py]=point(u);
     const r=size*(.74+.3*sin(freq*u+phase)+.18*cos(31*u))*between(.85,1.17);
     dab(px,py,r,r*.88,a,tone);
     if(j%5===0)dab(px+between(-r,r),py+between(-r,r),r*.54,r*.33,a,between(65,230))
    }
    for(let j=0;j<5;j++){
     const [px,py]=point(between(.28,1)),dir=a+between(-1.9,1.9),d=between(48,175);
     const curv=between(-1.8,1.8),r=between(9,31);
     let xx=px,yy=py;
     for(let k=0;k<30;k++){
      xx+=cos(dir+curv*k/30)*d/30;yy+=sin(dir+curv*k/30)*d/30;
      dab(xx,yy,r*(1-k/35),r*(1-k/35),dir,tone*.85)
     }
     for(let k=0;k<6;k++)dab(xx+between(-48,48),yy+between(-52,52),between(3,16),between(4,18),dir,between(85,240))
    }
    if(rand()<.8)holes.push([...point(between(.35,.97)),between(22,90),between(12,46),a+between(-1,1)])
   }
   dab(0,between(-45,45),between(44,98),between(92,214),0,between(105,213));
   g.globalCompositeOperation='destination-out';
   for(const h of holes)dab(...h,0);
   return [0,6,31,74].map(r=>{let tmp=canvas(800,1000),p=tmp.getContext('2d');p.filter='blur('+r+'px)';p.drawImage(c,0,0);let d=p.getImageData(0,0,800,1000).data,m=new Float32Array(800000);for(let i=0;i<m.length;i++)m[i]=d[i*4]*d[i*4+3]/65025;return m})
  }
  
  function sample(k,x,y){
   x=abs(x)*500;y=y*500+500;
   if(x>=799||y<0||y>=999)return 0;
   let i=floor(x)+floor(y)*800,u=x%1,v=y%1,m=maps[k];
   return ((1-u)*m[i]+u*m[i+1])*(1-v)+((1-u)*m[i+800]+u*m[i+801])*v
  }
  // Periodic turbulence. Rotate the sampling path to join the last and first frame.
  const tex=new Float32Array(512*512);
  function turbulence(){
   tex.fill(0);
  for(let j=0;j<6;j++){
   let s=8<<j,a=Float32Array.from({length:s*s},()=>rand()-.5);
   for(let i=0;i<tex.length;i++){
    let x=(i%512)*s/512,y=floor(i/512)*s/512,u=smooth(x%1),v=smooth(y%1);
    let x0=floor(x),x1=(x0+1)%s,y0=floor(y)*s,y1=(y0+s)%(s*s);
    tex[i]+=pow(.57,j)*((a[x0+y0]*(1-u)+a[x1+y0]*u)*(1-v)+(a[x0+y1]*(1-u)+a[x1+y1]*u)*v)
   }
  }
  }
  function noise(x,y){
   x=x*64+2048;y=y*64+2048;
   const u=x%1,v=y%1,a=floor(x)&511,b=(a+1)&511,c=(floor(y)&511)*512,d=(c+512)&262143;
   return (tex[a+c]*(1-u)+tex[b+c]*u)*(1-v)+(tex[a+d]*(1-u)+tex[b+d]*u)*v
  }
  const W=186,H=68,N=W*H,values=new Float32Array(N),grain=new Float32Array(N);
  // A fresh drop forms inside the last wisps. No time reversal at the loop.
  function ink(t){
   const seconds=t*12/TAU, bloom=smooth(seconds/7.55);
   const drift=smooth((seconds-7.35)/4.65),open=smooth((seconds-2.1)/4.9)*(1-drift);
   const fade=1-smooth((seconds-9.45)/2.55),reveal=smooth((seconds-.8)/3.2);
   t-=3.78;
   let ct=cos(t),st=sin(t);
   const size=.18+.81*bloom+.48*drift, height=.21+.79*pow(bloom,.68)+.48*drift;
   const warp=.17+.22*(1-open);
   const swirls=vortices.map(([x,y,a,spin,r])=>[x+.115*sin(t+a),y+.19*cos(t+a),spin*(2.55+.95*cos(t+a)),r]);
   for(let j=0;j<H;j++)for(let i=0;i<W/2;i++){
    let idx=j*W+i,x=(123.5-floor((i+.5)*248/W))/75,y=(floor((j+.5)*90/H)-44.5)/45;
    let u=x/size,v=y/height+.035*sin(t*2)-.12*x*(1-open);
    const radius=sqrt(u*u+v*v);
    const front=smooth((1.08+.51*bloom+.3*drift-radius)/.33);
    if(front===0||!reveal||!fade){values[idx]=values[j*W+W-1-i]=0;continue}
    u+=.31*drift*noise(u*3+st,v*3+ct);
    v+=.38*drift*noise(u*3+ct+2,v*3+st+1);
    let X=u,Y=v;
    {
     X+=.082*noise(u*4+ct,v*4+st);
     Y+=.11*noise(u*4+ct+3,v*4+st+2);
    }
    for(let q=0;q<swirls.length;q++){
     let r=swirls[q],dx=X-r[0],dy=Y-r[1],d=(dx*dx+dy*dy)*r[3];
     if(d<5){let angle=warp*r[2]*exp(-d)*2.2,s=sin(angle),c=cos(angle);X=r[0]+dx*c-dy*s;Y=r[1]+dx*s+dy*c}
    }
    let p=noise(2.2*X+.73*ct,2.2*Y+.67*st),q=noise(X*2.5-ct*.75+3,Y*2.5+st*.65+3);
    let a=X+warp*p,b=Y+warp*q;
    let f=noise(a*5.2+st*.42,b*5.2-ct*.4),h=noise(a*11.4+2+ct*.37,b*11.4+st*.34);
    let U=a+warp*.21*f,V=b+warp*.18*h;
    let edge=smooth((.98-abs(y))/.23)*smooth((1.57-x)/.33);
    let cloud=sample(3,U,V)*1.9;
    let z;
    {
     let liquid=sample(2,U,V)*1.42;
     let veins=exp(-abs(f+.24*h)*8);
     let swirl=noise(U*4+q+ct*.52,V*4+p+st*.52);
     let filaments=noise(U*8+swirl*1.7+f,V*8+swirl*2.3+q);
     z=liquid*(.65+1.24*f+.44*h)+cloud*(.02+.56*veins+.53*h)+.41*sample(1,U,V);
     z+=.76*filaments*sat(cloud*2.3)+.21*swirl;
     z+=.17*exp(-abs(.24+swirl)*13);
     z+=.31*exp(-12*(u*u+v*v));
     z=z*(1.03+.34*bloom)-.095;
    }
    z*=1-smooth((drift*.88-radius)/.46);
    z=edge*front*fade*reveal*(z+grain[idx]*(.11+.51*drift)*sat(z*5));
    values[idx]=values[j*W+W-1-i]=z;
   }
  }
  // Dense central ink, with an uneven capillary boundary and a thinning wake.
  function drop(t){
   const s=t*12/TAU,spread=smooth(s/5.5);
   const fresh=smooth((s-10.45)/1.55);
   const weight=1-smooth((s-1.5)/4.3)+fresh;
   if(weight<=0)return;
   const r=.177+.255*spread*(1-fresh);
   const a=cos(t),b=sin(t);
   for(let j=0;j<H;j++)for(let i=0;i<W/2;i++){
    const x=(123.5-floor((i+.5)*248/W))/75/r,y=(floor((j+.5)*90/H)-44.5)/45/r;
    if(x>2.4||abs(y)>2.3)continue;
    const idx=j*W+i,other=j*W+W-1-i;
    const p=noise(x*1.32+a,y*1.32+b),q=noise(1.58*x-b,1.58*y+a+3);
    const f=noise(3*x+p*2+b,3*y+q*2+a);
    const d=sqrt(x*x+y*y)+.46*p+.32*q+.2*f;
    const pigment=smooth((1.25-d)/.63)*(.99+.44*f+.29*grain[idx]);
    const fringe=smooth((1.7-d)/.75)*max(0,.21+.75*q+.4*f+.3*grain[idx]);
    const density=(pigment+fringe)*weight;
    values[idx]+=density;values[other]+=density
   }
  }
  
  function generate(id){
   number=String(id).padStart(6,'0');
   seed=Number(number);
   // Separate adjacent numbers before sampling the broad shape parameters.
   for(let i=0;i<12;i++)rand();
   maps=blot();turbulence();
   // Consume the original grain samples so that the seeded vortices stay unchanged.
   const original=Float32Array.from({length:248*90},()=>rand()-.5);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++)grain[y*W+x]=original[floor((y+.5)*90/H)*248+floor((x+.5)*248/W)];
   vortices=Array.from({length:9},(_,i)=>[between(.08,1.15),between(-.64,.64),rand()*TAU,i%2?1:-1,between(10,24)]);
  }
  generate(687322);
  
   const letters="   ..:;!i+=xtrj1uZ0X%#8B&@@";
   const atlas=canvas(64*12,20),a=atlas.getContext('2d');
   const img=canvas(W*6,H*10),p=img.getContext('2d');
   let tint='',last=-1;
   return function(ms,color){
    if(color===tint&&last===ms)return img;
    if(color!==tint){
     a.clearRect(0,0,atlas.width,atlas.height);
     a.textAlign='center';a.font='bold 20px Consolas,monospace';a.fillStyle=color;
     for(let i=0;i<64;i++){
      const f=i/63;a.globalAlpha=min(1,.28+f*1.38);
      a.fillText(letters[floor(f*(letters.length-1))],12*i+6,16)
     }
     tint=color
    }
    last=ms;
    const t=ms/3000*(5/8)*TAU;ink(t);drop(t);
    p.clearRect(0,0,img.width,img.height);
    for(let i=0;i<N;i++){
     let n=floor(sat(values[i])*63);if(n>=57)n=55+((i*19+floor(i/W)*31)%9);
     if(n>=4)p.drawImage(atlas,n*12,0,12,20,(i%W)*6,floor(i/W)*10,6,10)
    }
    return img
   }
  })();
  const clamp=x=>Math.max(0,Math.min(1,x));
  const themes=[['琥珀','#ffb508','#1c1006','#fff0ab'],['磷光绿','#75eba2','#071710','#d0ff6b'],['钴蓝','#85caff','#061326','#57f0df'],['银白','#f1f5fa','#101215','#ffffff']];

  function sourceTime(ms){
   const progress=clamp(ms/LIT);
   return 3000*(1-(1-progress)**2);
  }
  function draw(ms){
   const [,ink,,hot]=themes[theme],lit=ms>=LIT;
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
   c.translate(w/2,h/2);
   const im=field(sourceTime(ms),lit?hot:ink);
    const scale=Math.min(w*.94/im.width,h*.74/im.height);
    const iw=im.width*scale,ih=im.height*scale;
    c.save();c.globalAlpha=.86;
    if(lit){
      // One ignition flash, a short dip and a brighter steady afterglow.
      const age=ms-LIT;
      const flash=1-clamp((age-52)/42);
      const settle=clamp((age-132)/76);
      const power=settle*settle*(3-2*settle);
      c.globalAlpha=.18+.82*flash+.20*power;
      c.shadowColor=ink;c.shadowBlur=(5+9*flash)*scale;
      c.drawImage(im,-iw/2,-ih/2,iw,ih);
      c.globalAlpha=.48+.52*flash+.49*power;
      c.shadowBlur=(1+3*flash)*scale;
      if(flash>0){
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.8*flash;
        c.drawImage(im,-iw/2,-ih/2,iw,ih);c.restore()
      }
      c.save();
      const title=brandName;
      const size=Math.min(w/19,Math.max(18,Math.min(44,h*.04)));
      const gap=ih*.076+Math.min(h*.04,36)-size*.34;
      const step=size*.92,baseline=ih*.424+size*.34+gap*.8;
      c.font='bold '+size+'px Consolas,monospace';
      c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=flash>.5?'#fff':hot;
      c.shadowBlur=.7*size*(.26+.56*flash);
      for(let i=0;i<title.length;i++){
        c.fillText(title[i],(i-(title.length-1)/2)*step,baseline)
      }
      c.restore();
    }
    c.drawImage(im,-iw/2,-ih/2,iw,ih);
   c.restore();
  }
  let frame=0,previous=-1,deadline=0,holdStart=null;
  const start=performance.now();
  function dispose(){
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    canvas.remove();
  }
  function tick(now){
    const elapsed=Math.max(0,now-start);
    const resized=w!==innerWidth||h!==innerHeight;
    if(resized){w=canvas.width=innerWidth;h=canvas.height=innerHeight}
    if(elapsed>=LIT&&holdStart===null)holdStart=now;
    const age=holdStart===null?0:now-holdStart;
    if(age>=HOLD){done();return}
    const index=holdStart===null?Math.floor(elapsed*FPS/1000):age<208?'flash':'held';
    if(resized||previous!==index||index==='flash'){
      draw(holdStart===null?index*1000/FPS:LIT+age);
      previous=index;
    }
    frame=requestAnimationFrame(safeTick);
  }
  function safeTick(now){
    try{tick(now)}catch{done()}
  }
  wrapper.append(canvas);
  try{tick(start)}catch(e){dispose();throw e}
  deadline=setTimeout(done,LIT+HOLD+1000);
  return dispose;
}

// One clock per activation. Only change the layer mask at an actual edge,
// so newly mounted controls join the current phase instead of starting over.
function stagedReveal(wrapper){
  const layers=[
    ['bar',0],['labels',225],['frame',485],['titles',705],['cells',910],
    ['nav',1100],['list',1255],['feed',1385],['status',1530],['input',1710]
  ];
  const edges=layers.flatMap(([,at])=>[at,at+67,at+110]).sort((a,b)=>a-b);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const events=['pointerdown','keydown','wheel','beforeinput','compositionstart','visibilitychange'];
  let started=remount,timer=0,disposeBoot=null;
  const urgent='[data-codex-approval-surface]:not([data-codex-approval-surface=false]),[data-codex-composer-request=true],[data-testid=stop-button],[aria-label="停止"],[aria-label="停止生成"],[aria-label="Stop" i],[aria-label="Stop generating" i]';
  function boot(){
    stop();
    started=true;
    if(reduced.matches||wrapper.hidden||document.hidden||document.querySelector(urgent))return;
    if(!window.CanvasRenderingContext2D){play();return}
    try{disposeBoot=inkBoot(wrapper,play)}catch{play();return}
    for(const type of events)document.addEventListener(type,stop,{capture:true,passive:true});
    reduced.addEventListener('change',stop);
  }
  function stop(){
    if(!timer&&!disposeBoot)return;
    clearStage();
  }
  function clearStage(){
    disposeBoot?.();
    disposeBoot=null;
    clearTimeout(timer);
    timer=0;
    wrapper.removeAttribute('data-unlit');
    for(const type of events)document.removeEventListener(type,stop,true);
    reduced.removeEventListener('change',stop);
  }
  function play(){
    clearStage();
    started=true;
    if(reduced.matches||wrapper.hidden||document.hidden)return;
    const start=performance.now();
    function step(){
      const elapsed=performance.now()-start;
      const next=edges.find(ms=>ms>elapsed);
      if(next===undefined){clearStage();return}
      const off=layers.filter(([,at])=>elapsed<at||(elapsed>=at+67&&elapsed<at+110));
      wrapper.setAttribute('data-unlit',off.map(([name])=>name).join(' '));
      timer=setTimeout(step,Math.ceil(next-elapsed));
    }
    for(const type of events)document.addEventListener(type,stop,{capture:true,passive:true});
    reduced.addEventListener('change',stop);
    step();
  }
  return {play,boot,stop,once(){
    if(!started&&!document.hidden)boot();
    else if(disposeBoot&&document.querySelector(urgent))stop();
  }};
}

  const {top,foot,buttons,nav,pins,clock,brand:logo}=bars();

  const wrapper=elem('div','ctr-relay'), layout=elem('style','ctr-geometry');
  wrapper.lang=lang;
  const intro=stagedReveal(wrapper);
  const panel=controls(logo,options,schedule,intro.play,intro.boot);
  const picker=palettePicker(wrapper,intro.play);
  const effects=effectsToggle(wrapper);
  let reveal=false,summaryChecked=false;
  function rememberSummary(e){
    if(e.target.closest?.('[data-thread-summary-panel-toggle]'))summaryChecked=true;
  }
  document.addEventListener('click',rememberSummary,true);
  const tick=()=>{const d=new Date();clock.textContent=d.toLocaleDateString('sv-SE').replaceAll('-',' / ')+'\n'+d.toTimeString().slice(0,8)+'  GMT'+(d.getTimezoneOffset()<=0?'+':'')+(-d.getTimezoneOffset()/60)};
  tick();const timer=setInterval(tick,1000);
  pins.onclick=()=>{reveal=!reveal;schedule()};
  const rails=['side','main'].map(id=>elem('div','ctr-rim ctr-'+id));
  const heading=elem('div','ctr-module');
  rails[1].append(heading);
  for(const el of rails)el.setAttribute('aria-hidden','true');
  wrapper.hidden=true;
  const stage=elem('div','ctr-stage');
  let original=false;
  const directory=projectPanel(()=>{original=true;schedule()});
  const session=elem('div','ctr-session'),sessionLabel=elem('strong','',sections.chat);
  const folder=elem('span','ctr-path'),folderName=elem('span','ctr-name');
  folder.append(folderName,elem('span','ctr-slash','/'));
  session.append(elem('b','','03'),sessionLabel,folder);
  session.setAttribute('aria-hidden','true');
  stage.append(...rails,nav,directory.box,foot);
  wrapper.append(top,stage,session,panel,directory.tip,layout);root.append(wrapper);
  const appBar=applicationBar({wrapper,top,panel,options,directory,buttons});
  const readout=foot.querySelector('.ctr-info span');
  readout.after(picker,effects);
  readout.title=t('悬停查看当前会话的 RELAY 排版参数','Hover for RELAY layout details');
  readout.addEventListener('pointerenter',()=>{readout.title=inspect(currentView(document),wrapper)});
  let mounted=new Map(), raf=0, disposed=false, previous='', watching=[],surface=null;
  const resize=new ResizeObserver(schedule);
  const replies=trackReplies(schedule),watchProgress=trackProgress(schedule),rememberProgress=progressMemory();
  function schedule(){
    if(!disposed&&!raf)raf=requestAnimationFrame(refresh);
  }
  function mark(next){
    for(const [node,role] of mounted)if(next.get(node)!==role)node.removeAttribute(tag(role));
    for(const [node,role] of next)if(node&&!node.hasAttribute(tag(role)))node.setAttribute(tag(role),'');
    mounted=next;
  }
  function track(nodes){
    if(watching.length===nodes.length&&nodes.every((n,i)=>watching[i]===n))return;
    resize.disconnect();watching=nodes;
    for(const n of nodes)resize.observe(n);
  }
  function reset(){
    intro.stop();
    wrapper.hidden=true;
    appBar.close();
    replies(null);watchProgress(null);
    if(panel.hidePopover&&panel.matches(':popover-open'))panel.hidePopover();
    surface?.removeAttribute(tag('page'));surface=null;
    directory.update(null);
    mark(new Map());wrapper.hidden=true;previous='';layout.textContent='';
  }
  function refresh(){
    raf=0;
    if(forced.matches){track([]);reset();return}
    // A modal can mask the sidebar, menu and transcript separately while main
    // stays visible. Preserve the whole layout before currentView reclassifies it.
    if(surface?.isConnected && !surface.closest('[hidden],[data-app-shell-active-page=false]')){
      for(const dialog of document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]')){
        if(wrapper.contains(dialog)||dialog.closest('[hidden],[inert],[aria-hidden=true],dialog:not([open]),[data-app-shell-active-page=false]'))continue;
        if(!dialog.matches('dialog[open],[aria-modal=true],[role=alertdialog]') &&
           !watching.some(node=>node.closest('[inert],[aria-hidden=true]')))continue;
        if(dialog.getBoundingClientRect().width>0 && getComputedStyle(dialog).visibility!=='hidden' &&
           surface.getBoundingClientRect().width>0)return;
      }
    }
    const view=currentView(document);
    if(!view){track([]);reset();return}
    const {main,side,title,titleArea,top:head,transcript,kind}=view;
    if(!summaryChecked&&kind==='chat'){
      const toggle=document.querySelector('[data-thread-summary-panel-toggle][aria-pressed]:not(:disabled)');
      if(toggle?.getClientRects().length&&!toggle.closest('[inert],[aria-hidden=true],[data-app-shell-active-page=false]')){
        summaryChecked=true;
        if(toggle.getAttribute('aria-pressed')==='true')toggle.click();
      }
    }
    const menu=applicationMenu(document);
    track([main,side,title,titleArea,session,transcript,menu,...(menu?.children||[])].filter(Boolean));
    const m=main.getBoundingClientRect(), sr=side?.getBoundingClientRect();
    if(m.width<200||m.height<230){reset();return}
    if(surface!==main){surface?.removeAttribute(tag('page'));surface=main}
    if(main.getAttribute(tag('page'))!==kind)main.setAttribute(tag('page'),kind);
    const s=sr&&sr.width>125&&sr.height>230&&sr.right<=m.left+12?sr:null;
    const left=Math.max(0,s?s.left:m.left),right=Math.min(innerWidth,m.right);
    const width=Math.floor(right-left), titleBox=title?.getBoundingClientRect();
    // Read the unshifted host geometry even on repeated resize/observer passes.
    const offset=title?parseFloat(getComputedStyle(title).getPropertyValue('--rl-offset'))||0:0;
    const desktopTop=titleBox&&titleBox.height<110?titleBox.bottom-offset:0;
    const y=Math.ceil(Math.max(0,desktopTop,m.top,s?s.top:0));
    const end=Math.floor(Math.min(innerHeight,m.bottom,s?s.bottom:innerHeight));
    const show=width>=790&&end-y>=465&&m.width>=410;
    const inset=width>=1500?23:width>=1100?15:8;
    // shellGrid insets both rails equally. Keep the divider on their midpoint
    // even when the menu and the standalone toolbar have different origins.
    const axis=s?(s.right+m.left)/2:null;
    const brandFrom=x=>axis===null?Math.min(width*.22,470):axis-x;
    const bar=show&&menu&&menuSlot(menu,width,brandFrom(menu.getBoundingClientRect().left),options.menus);
    const slot=bar?.docked?bar:null;
    const brand=brandFrom(slot?slot.left:left+inset);
    // The Windows menu persists across routes. The feed, composer and title
    // mount independently, so none of them should size the menu or the rails.
    const integrated=slot&&['chat','new','other'].includes(kind)&&!title?.contains(menu);
    const row=integrated&&titleArea?.getBoundingClientRect();
    const dock=row&&row.height>=24&&row.height<=64&&row.top-offset>=slot.top+30&&row.bottom-offset<=desktopTop+2;
    const compact=options.compact;
    const height=integrated?(compact?44:width>=1550?60:50):slot?slot.height:compact?44:width>=1550?65:44;
    const bottom=!options.footer?8:compact?62:width>=1450?103:width>=1100?81:64;
    foot.hidden=!options.footer;
    const inlinePicker=compact||foot.hidden;
    if(inlinePicker!==(picker.parentNode===panel)){
      if(inlinePicker)panel.firstChild.after(picker,effects);
      else readout.after(picker,effects);
    }
    wrapper.toggleAttribute('data-tools',options.tools);
    wrapper.toggleAttribute('data-dense',compact);
    const topGap=integrated?slot.top+height+8-y:slot?Math.max(6,slot.top+height-y+6):height+10;
    const next=new Map([[main,'main']]);
    top.toggleAttribute('data-docked',!!slot);
    top.dataset.command=slot?.command||'full';
    const room=slot?slot.space:width-inset*2-brand-224;
    const clockFits=room>=(options.menus?644:235);
    clock.hidden=!options.clock||!clockFits;
    appBar.update(show&&options.menus,room-(clock.hidden?0:224),slot?slot.used+16:0);
    if(slot)next.set(menu,'menu');
    if(bar&&(slot||options.menus))for(const [node,role] of bar.items)next.set(node,role);
    const shift=dock?y+topGap+3-row.top+offset:0;
    const resolved=resolve(view);
    const count=buttons.filter(btn=>{
      const id=btn.dataset.action;
      btn.hidden=hiddenNav.has(id)||(id!=='commands'&&id!=='new'&&id!=='projects'&&!resolved.has(id));
      return !btn.hidden&&id!=='commands';
    }).length;
    const navWidth=s?s.width-inset-10:0;
    const navHeight=options.nav&&show&&s&&navWidth>=200&&end-y-topGap-bottom>=410&&kind!=='settings'?
      Math.min(compact?36+32*count:45+42*count,Math.floor((end-y-topGap-bottom)*.52)):0;
    nav.hidden=!navHeight;
    nav.toggleAttribute('data-compact',navWidth<294);
    const strip=show&&!dock&&kind!=='chat'&&end-y>=610&&m.width>=550?(width>=1550?48:40):0;
    heading.hidden=!strip;
    if(heading.textContent!==sections[kind])heading.textContent=sections[kind];
    // A docked browser reduces the reading area without resizing the window.
    if(transcript && main.contains(transcript) && transcript!==main){
      next.set(transcript,transcript.getBoundingClientRect().width<680?'compact':'wide');
    }
    if(s)next.set(side,'side');
    if(title && !next.has(title) && title!==main && title!==side)next.set(title,'title');
    if(head)next.set(head,'head');
    if(navHeight){
      for(const el of side.querySelectorAll('[data-sidebar-destination],[data-sidebar-primary-navigation] :is(button,a,[role=button])')){
        if([el.dataset.sidebarDestination,el.getAttribute('aria-label'),el.textContent].some(v=>v?.trim().toLowerCase()==='dot'))next.set(el,'fold');
      }
    }
    if(s&&options.tree)projectBranches(side,next);
    if(s&&resolved.has('projects'))next.set(resolved.get('projects'),'projects');
    const pin=resolved.get('pinned');
    const section=pin?.closest('[data-app-action-sidebar-section],[data-sidebar-section]');
    const pinGroup=section&&!section.querySelector('[data-app-action-sidebar-project-row],[data-app-action-sidebar-project-list-id],[data-project-id]')?section:null;
    const pinned=s?side.querySelectorAll('[data-app-action-sidebar-thread-pinned=true]'):[];
    const hasPins=!!(pin||pinned.length);
    pins.disabled=!hasPins;pins.textContent=hasPins?(reveal?t('收起置顶 ▴','Hide pins ▴'):t('置顶 ⌄','Pins ⌄')):t('置顶','Pins');
    pins.title=hasPins?t('显示或收起原生置顶会话','Toggle pinned chats'):t('置顶','Pins');pins.setAttribute('aria-expanded',String(reveal));
    if(navHeight&&!reveal){
      if(pinGroup)next.set(pinGroup,'fold');
      else {if(pin)next.set(pin,'fold');for(const row of pinned)next.set(row,'fold')}
    }
    if(!options.directory||!options.nav)original=false;
    const model=navHeight&&options.directory&&!original&&!reveal?directoryModel(side,view,rememberProgress):null;
    const gapBelow=model?Math.max(3,Math.round(end-bottom-model.scroll.getBoundingClientRect().bottom)):0;
    const explorer=model&&end-bottom-gapBelow-(y+topGap+navHeight)>165&&!next.has(model.scroll);
    directory.update(explorer?model:null);
    watchProgress(explorer?model:null);
    if(explorer)next.set(model.scroll,'park');
    directory.box.toggleAttribute('data-lines',options.tree);
    // Reserve the prefix inside the native title row. Leave its dropdown,
    // tab strip and toolbar mounted and clickable, including during splits.
    const badge=dock&&row.width>=520&&row.left>=m.left-16&&row.left<m.left+90;
    session.hidden=!badge;
    let reserve=0;
    if(badge){
      if(sessionLabel.textContent!==sections[kind])sessionLabel.textContent=sections[kind];
      const label=kind==='chat'&&row.width>=840?activeProject(side,model):'';
      folder.hidden=!label;
      if(folderName.textContent!==label)folderName.textContent=label;
      session.toggleAttribute('data-short',row.width<720);
      const pos='left:'+Math.max(row.left+12,m.left+(s?4:inset)+10)+'px;top:'+(y+topGap+3)+'px;height:'+row.height+'px;--rl-path:'+Math.min(182,Math.floor(row.width*.16))+'px';
      if(session.dataset.pos!==pos){session.style.cssText=pos;session.dataset.pos=pos}
      reserve=Math.ceil(session.getBoundingClientRect().width+parseFloat(session.style.left)-row.left)+15;
    }
    const selected=actions.some(([key])=>key===kind)?kind:
      actions.find(([key])=>key!=='commands'&&active(resolved.get(key)))?.[0]||
      (kind==='chat'?'projects':null);
    buttons.forEach(btn=>{
      const id=btn.dataset.action,target=resolved.get(id),available=(id==='projects'&&!!navHeight&&options.directory&&(!!explorer||original))||!!target&&(id==='commands'||!!s);
      const label=btn.getAttribute('aria-label');
      const state=id===selected;
      btn.disabled=!available&&!(id==='commands'&&options.menus);
      btn.setAttribute('aria-pressed',String(!!state));
      btn.title=available?label:id==='commands'?(options.menus?t('RELAY 命令列表','RELAY commands'):t('在 Codex 中按 Ctrl+K','Press Ctrl+K in Codex')):t('当前视图未找到此入口，请使用原生导航','Unavailable here. Use native navigation.');
      // Preserve all native groups, expanders, keyboard links and unrecognised entries.
      if(show&&(navHeight||id==='commands')&&available&&target&&s&&side.contains(target)&&id!=='projects'&&
         kind!=='settings'&&target.matches('button,a[href],[role=button]')&&(hiddenNav.has(id)||!target.hasAttribute('aria-expanded'))&&
         !target.querySelector('button,a,[role=button]')&&!next.has(target))next.set(target,'mirror');
    });
    rails[0].hidden=!s;
    const frame=show?shellGrid({left,right,start:y+topGap,end,side:s,main:m,inset,bottom,nav:navHeight,strip}):{grid:'',css:''};
    let geo=frame.css;
    if(integrated)geo+='[data-ct-relay-menu]{height:'+height+'px!important;min-height:'+height+'px!important;align-items:center!important}';
    if(dock){
      const x=m.left+(s?4:inset)+3;
      geo+='[data-ct-relay-title]{--rl-offset:'+shift+'px;translate:0 var(--rl-offset)!important;clip-path:inset(0 '+Math.max(0,titleBox.right-m.right+inset+3)+'px 0 '+Math.max(0,x-titleBox.left)+'px);box-shadow:inset 0 -3px var(--rl-p-rim,#aa711c)}'+
        '[data-ct-relay-title] [data-app-shell-main-titlebar]{'+(badge?'padding-inline-start:'+reserve+'px!important;':'')+'padding-inline-end:'+(inset+8)+'px!important}';
    }
    const signature=[gapBelow,left,width,y,end,inset,height,bottom,geo,frame.grid,s?.width,show,slot?.left,slot?.width,slot?.top,slot?.right,brand,navHeight,count].join('/');
    if(signature!==previous){
      top.style.cssText=slot?'left:'+slot.left+'px;width:'+slot.width+'px;top:'+slot.top+'px':'';
      stage.style.cssText=frame.grid+';--rl-account:'+gapBelow+'px';
      nav.style.setProperty('--rl-count',String(count));
      heading.style.height=strip+'px';
      layout.textContent=geo+(slot?'[data-ct-relay-menu]{padding-left:'+(brand+12)+'px!important}':'');
      wrapper.style.cssText='--rl-left:'+(left+inset)+'px;--rl-width:'+(width-inset*2)+'px;--rl-top:'+(y+1)+'px;--rl-height:'+height+'px;--rl-bottom:'+(innerHeight-end)+'px;--rl-foot:'+(bottom-9)+'px;--rl-brand:'+brand+'px';
      top.style.setProperty('--rl-caption',(slot?slot.right:12)+'px');
      previous=signature;
    }
    if(!show&&panel.hidePopover&&panel.matches(':popover-open'))panel.hidePopover();
    wrapper.hidden=!show;
    mark(next);
    replies(show&&main.contains(transcript)?transcript:null);
    if(show)intro.once();
    else intro.stop();
  }
  wrapper.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-action]');
    if(btn&&!btn.disabled){
      if(btn.dataset.action==='commands'&&options.menus&&!resolve(currentView(document)).has('commands')){
        appBar.commands(btn);return;
      }
      if(btn.dataset.action==='projects'&&options.directory){
        if(!directory.box.hidden){
          if(resolve(currentView(document)).get('projects')?.getAttribute('aria-expanded')==='false')invoke('projects',document);
          directory.resetFilter();return;
        }
        const returning=original;
        original=false;reveal=false;
        if(returning){schedule();return}
      }
      if(!invoke(btn.dataset.action,document)){
        for(const [n,role] of mounted)if(role==='mirror')n.removeAttribute(tag(role));
      }
      schedule();
    }
  });
  const observer=new MutationObserver(changes=>{
    for(const change of changes){
      const el=change.target;
      if(wrapper.contains(el))continue;
      if(change.type==='childList'&&el.closest?.('[data-thread-find-target="conversation"],[contenteditable=true]')&&el.isConnected)continue;
      if(change.type==='attributes'&&el.parentElement?.closest('[data-thread-find-target="conversation"],[contenteditable=true]'))continue;
      schedule();break;
    }
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,
    attributeFilter:[...pageAttributes,...progressAttributes,'data-app-action-sidebar-project-show-all','data-app-shell-active-page','aria-selected','aria-current','aria-label','aria-expanded','hidden','aria-hidden','data-state','aria-disabled','disabled','inert','open','aria-modal']});
  const forced=matchMedia('(forced-colors: active)');
  forced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  window.addEventListener('resize',schedule);
  function cleanup(){
    if(disposed)return;
    disposed=true;clearInterval(timer);cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();
    window.removeEventListener('resize',schedule);forced.removeEventListener('change',schedule);
    document.removeEventListener('visibilitychange',schedule);
    document.removeEventListener('click',rememberSummary,true);
    appBar.dispose();directory.dispose();reset();wrapper.remove();
  }
  refresh();
  return cleanup;
}
