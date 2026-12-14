import './theme.css';
import {actions, currentView, resolve, invoke} from './adapter.js';

const legends=[
  ['Ctrl+N','新会话'],['Ctrl+F','会话内查找'],['Ctrl+Alt+P','切换置顶'],
  ['Ctrl+Alt+A','下个待处理'],['Ctrl+Shift+M','选择模型'],['Ctrl+P','查找文件'],
  ['Ctrl+'+String.fromCharCode(96),'终端'],['Ctrl+Shift+G','审查变更'],['Ctrl+,','设置']
];
const symbol='M0 0H22L15 8H0ZM0 12H12L5 20L12 28H0V24L-3 20L0 16ZM0 32H15L22 40H0Z M58 0H36L43 8H58ZM58 12H46L53 20L46 28H58V24L61 20L58 16ZM58 32H43L36 40H58Z M16 20L29 4L42 20L29 36Z M23.5 20L29 27L34.5 20L29 13Z';
function elem(tag,cls,text){
  const el=document.createElement(tag);
  el.className=cls;
  if(text)el.textContent=text;
  return el;
}
function bars(){
  const top=elem('nav','ctr-top'),foot=elem('footer','ctr-foot');
  top.setAttribute('aria-label','RELAY 顶栏');
  const brand=elem('div','ctr-brand');
  const ns='http://www.w3.org/2000/svg',logo=document.createElementNS(ns,'svg'),mark=document.createElementNS(ns,'path');
  logo.setAttribute('viewBox','-3 0 64 40');logo.setAttribute('aria-hidden','true');
  mark.setAttribute('d',symbol);mark.setAttribute('fill-rule','evenodd');logo.append(mark);
  brand.append(logo,elem('strong','','CODEX_TACTICAL'));top.append(brand);
  const buttons=actions.map(([id,en,zh],i)=>{
    const btn=elem('button','ctr-button');
    btn.type='button';btn.dataset.action=id;btn.setAttribute('aria-label',zh);
    if(id==='commands')btn.append(elem('i','ctr-search'),elem('span','',zh),elem('kbd','','[CTRL+K]'));
    else btn.append(elem('b','',String(i+1).padStart(2,'0')),elem('strong','',en),elem('span','',zh));
    top.append(btn);
    return btn;
  });
  const keys=elem('div','ctr-keys');
  for(const [key,name] of legends){
    const cell=elem('div','ctr-key');
    cell.append(elem('kbd','',key.toUpperCase()),elem('span','',name));
    keys.append(cell);
  }
  const info=elem('div','ctr-info');
  info.append(elem('span','','RELAY  /  01     AMBER'),elem('span','','WINDOWS   │   默认快捷键'),elem('span','','END OF TRANSMISSION'));
  foot.append(keys,info);
  return {top,foot,buttons};
}
const tag=key=>'data-ct-relay-'+key;
function active(target){
  return target?.matches('[aria-current=page],[aria-selected=true],[data-state=active]');
}
export function activate({root,onCleanup}){
  if(!root || window.top!==window.self)return;
  const {top,foot,buttons}=bars();
  const wrapper=elem('div','ctr-relay'), layout=elem('style','ctr-geometry');
  const rails=['side','main'].map(id=>elem('div','ctr-rim ctr-'+id));
  for(const el of rails)el.setAttribute('aria-hidden','true');
  wrapper.hidden=true;
  wrapper.append(top,foot,...rails,layout);root.append(wrapper);
  let mounted=new Map(), raf=0, disposed=false, previous='', watching=[];
  const resize=new ResizeObserver(schedule);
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
    mark(new Map());wrapper.hidden=true;previous='';layout.textContent='';
  }
  function refresh(){
    raf=0;
    const view=currentView(document);
    if(!view){track([]);reset();return}
    const {main,side,title,top:head}=view;
    track([main,side,title].filter(Boolean));
    const m=main.getBoundingClientRect(), sr=side?.getBoundingClientRect();
    if(m.width<200||m.height<230){reset();return}
    const s=sr&&sr.width>125&&sr.height>230&&sr.right<=m.left+12?sr:null;
    const left=Math.max(0,s?s.left:m.left),right=Math.min(innerWidth,m.right);
    const width=Math.floor(right-left), titleBox=title?.getBoundingClientRect();
    const desktopTop=titleBox&&titleBox.height<110?titleBox.bottom:0;
    const y=Math.ceil(Math.max(0,desktopTop,m.top,s?s.top:0));
    const end=Math.floor(Math.min(innerHeight,m.bottom,s?s.bottom:innerHeight));
    const show=width>=790&&end-y>=465&&m.width>=410&&!matchMedia('(forced-colors: active)').matches;
    const inset=width>=1500?23:width>=1100?15:8;
    const height=width>=1550?65:width>=1120?54:44;
    const bottom=width>=1450?103:width>=1100?81:64;
    const topGap=height+11, next=new Map([[main,'main']]);
    if(s)next.set(side,'side');
    if(head)next.set(head,'head');
    const resolved=resolve(view);
    for(const id of ['pinned','projects'])if(resolved.has(id)&&s)next.set(resolved.get(id),id);
    const other=actions.some(([key])=>key!=='projects'&&active(resolved.get(key)));
    buttons.forEach(btn=>{
      const id=btn.dataset.action,t=resolved.get(id),available=!!t&&(id==='commands'||!!s);
      const label=btn.getAttribute('aria-label');
      const state=available&&(id==='projects'?!other:active(t));
      btn.disabled=!available;
      btn.setAttribute('aria-pressed',String(!!state));
      btn.title=available?label:id==='commands'?'在 Codex 中按 Ctrl+K':'当前视图未找到此入口，请使用原生导航';
      // Preserve all native groups, expanders, keyboard links and unrecognised entries.
      if(show&&available&&s&&side.contains(t)&&id!=='projects'&&
         t.matches('button,a[href],[role=button]')&&!t.hasAttribute('aria-expanded')&&
         !t.querySelector('button,a,[role=button]')&&!next.has(t))next.set(t,'mirror');
    });
    // Padding belongs to the identified panes, not to the draggable window title.
    const pane=(key,r)=>{
      const x0=key==='side'||!s?inset:4,x1=key==='side'?4:inset;
      const start=y+topGap,stop=end-bottom;
      return '[data-ct-relay-'+key+']{padding:'+Math.max(0,start-r.top+3)+'px '+(x1+3)+'px '+Math.max(0,r.bottom-stop+3)+'px '+(x0+3)+'px!important;}'+
        '.ctr-relay .ctr-'+key+'{left:'+(r.left+x0)+'px;top:'+start+'px;width:'+(r.width-x0-x1)+'px;height:'+(stop-start)+'px}';
    };
    rails[0].hidden=!s;
    const geo=show?pane('main',m)+(s?pane('side',s):''):'';
    const signature=[left,width,y,end,inset,height,bottom,geo,s?.width,show].join('/');
    if(signature!==previous){
      layout.textContent=geo;
      wrapper.style.cssText='--rl-left:'+(left+inset)+'px;--rl-width:'+(width-inset*2)+'px;--rl-top:'+(y+1)+'px;--rl-height:'+height+'px;--rl-bottom:'+(innerHeight-end)+'px;--rl-foot:'+(bottom-9)+'px;--rl-brand:'+(s?Math.round(s.width-inset-4):Math.round(width*.22))+'px';
      previous=signature;
    }
    wrapper.hidden=!show;
    mark(next);
  }
  top.addEventListener('click',e=>{
    const btn=e.target.closest('button[data-action]');
    if(btn&&!btn.disabled){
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
      if(el.closest?.('[data-thread-find-target="conversation"],[contenteditable=true]')&&el.isConnected)continue;
      schedule();break;
    }
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,
    attributeFilter:['data-app-shell-active-page','aria-selected','aria-current','aria-label','aria-expanded','hidden','aria-hidden','data-state','disabled','inert']});
  const forced=matchMedia('(forced-colors: active)');
  forced.addEventListener('change',schedule);
  window.addEventListener('resize',schedule);
  function cleanup(){
    if(disposed)return;
    disposed=true;cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();
    window.removeEventListener('resize',schedule);forced.removeEventListener('change',schedule);
    reset();wrapper.remove();
  }
  onCleanup(cleanup);
  refresh();
}
