// Public page semantics only. Keep names and structural fallbacks in one place.
export const actions = [
  ['new', 'NEW TASK', '新建会话', ['新建会话','新建聊天','新聊天','新建对话','新对话','新建任务','新任务','New chat','New thread','New task','Start new chat','new-chat','new-thread']],
  ['projects','PROJECTS','项目',['项目','项目列表','Projects','Project list','项目工作区']],
  ['schedule','SCHEDULED','定时任务',['定时任务','计划任务','定时','计划','自动化','Scheduled','Automations','Scheduled tasks','scheduled-tasks','自动化任务']],
  ['plugins','PLUGINS','插件',['插件','Plugins','插件市场','Plugin marketplace']],
  ['sites','SITES','站点',['站点','网站','Sites']],
  ['files','LIBRARY','资料空间',['资料空间','资料库','Library']],
  ['review','CODE REVIEW','代码审查',['代码审查','Code review','Code reviews','code-review']],
  ['more','MORE','更多',['更多','更多…','More','More…','More destinations','更多功能']],
  ['commands','COMMANDS','命令菜单',['命令菜单','打开命令菜单','命令面板','打开命令面板','Command menu','Command palette','Open command menu','Open command palette','command-menu','command-palette']],
];
const labels = new Map();
function clean(s) {
  return (s||'').trim().toLowerCase().replace(/\s*[(（]?(?:ctrl|cmd|⌘|alt|shift)[ +⇧⌘].*$/i,'').replace(/\s+/g,' ');
}
for(const [id,,,words] of actions) for(const word of words) labels.set(clean(word),id);
for(const word of ['pinned','pins','已置顶','置顶','置顶会话']) labels.set(word,'pinned');
const navItem = 'button,a[href],[role="button"],[role="link"],[role="tab"],[role="menuitem"]';
const heading = 'h2,h3,h4,[role="heading"],[data-sidebar-section-title],[data-app-action-sidebar-section-heading],[data-app-action-sidebar-section-toggle],[data-sidebar-sticky-heading],[aria-expanded],summary';
function identity(el) {
  const names=[el.getAttribute('aria-label'),el.title,el.dataset.testid,el.dataset.sidebarDestination,el.dataset.appActionSidebarSectionHeading,el.firstElementChild?.tagName==='SPAN'?el.firstElementChild.textContent:null];
  if(el.childElementCount<9 && el.textContent.length<110) names.push(el.textContent);
  for(const candidate of names) {
    const key=labels.get(clean(candidate));
    if(key)return key;
  }
}
function usable(el) {
  return el && !el.matches(':disabled') && !el.closest('[aria-disabled=true],'+inactive);
}
export const sections={
  chat:'SESSION LOG',new:'NEW TASK',projects:'PROJECTS',schedule:'SCHEDULED',plugins:'PLUGINS',
  sites:'SITES',search:'SEARCH',review:'REVIEW',files:'FILES',skills:'SKILLS',settings:'SETTINGS',other:'WORKSPACE'
};
const markers=[
  ['settings','[data-settings-panel],[data-settings-standard-rows],[data-settings-panel-slug]'],
  ['schedule','[data-scheduled-tasks-main],[data-automation-card]'],
  ['search','[data-desktop-search]'],['projects','[data-projects-rows],[data-projects-header]'],
  ['sites','[data-sites-usage-summary]'],['files','[data-library-item],[data-library-column],[data-library-card]'],
  ['plugins','[data-plugin-contextual-navigation],[data-plugin-description-table],[data-plugin-impression-id]'],
  ['skills','[data-skill-icon]'],['review','[data-app-action-review-scroll],[data-pull-request-page-heading]']
];
const inactive='[hidden],[inert],[aria-hidden=true],[data-app-shell-active-page=false],dialog,[role=dialog],[role=menu],[role=alertdialog]';

// A desktop turn can render the activity window, streamed text and final
// answer as siblings, or put them all inside one transcript. Never move them.
const promptRow='[data-user-message-bubble],[data-message-author-role=user],[data-message-role=user],[data-conversation-role=user]';
const replyRow=[
  '[data-turn-transcript]','[data-talvt-turn-state]','[data-turn-activity-window]',
  '[data-turn-section]','[data-turn-response]','[data-local-conversation-final-assistant=true]',
  '[data-message-author-role=assistant]','[data-message-role=assistant]','[data-conversation-role=assistant]',
  '[data-markdown-text-style=assistant-message]','[data-live-response-surface]',
  ':is([data-turn-key],[data-turn-transcript],[data-virtualized-turn-content],[data-talvt-turn-state]) [data-transcript-key]'
].join(',');
const replyMark='data-ct-relay-reply';
const messageRows=promptRow+','+replyRow;
const changedRows=messageRows+',['+replyMark+'],[data-virtualized-turn]';
const ignoreRow=inactive+',[data-open=false],[data-closing],[data-codex-composer-root],[contenteditable=true],pre,code';

// The first painted line may sit below a spacer, e.g. a reconnect notice.
// Measure a single glyph, excluding icons and accessibility-only labels.
function replyCenter(row){
  const box=row.getBoundingClientRect();
  if(!box.height)return '';
  const walker=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
  for(let n=0;n<48;n++){
    const text=walker.nextNode();
    if(!text)break;
    const start=text.data.search(/\S/),parent=text.parentElement;
    if(start<0||parent.closest('svg,style,script,.sr-only,[hidden],[aria-hidden=true],[data-open=false],[data-closing]'))continue;
    const range=document.createRange();
    range.setStart(text,start);range.setEnd(text,start+1);
    const rect=range.getBoundingClientRect();
    if(!rect.width||!rect.height||rect.bottom<=box.top||rect.top>=box.bottom||getComputedStyle(parent).visibility!=='visible')continue;
    const center=rect.top+rect.height/2-box.top-row.clientTop;
    if(center>=0&&center<=box.height)return center.toFixed(2)+'px';
  }
  return '';
}

export function trackReplies(onChange){
  let feed=null,marked=new Map();
  const align=nodes=>{
    const measurements=[];
    for(const el of nodes){
      if(!marked.has(el)||marked.get(el)==='part')continue;
      const y=replyCenter(el);
      if(el.style.getPropertyValue('--rl-reply-center')!==y)measurements.push([el,y]);
    }
    for(const [el,y] of measurements)el.style.setProperty('--rl-reply-center',y);
  };
  const sizes=new ResizeObserver(entries=>align(entries.map(e=>e.target)));
  function release(el){
    sizes.unobserve?.(el);
    el.style.removeProperty('--rl-reply-center');
  }
  function update(){
    const next=new Map();
    let owner=null,lead=null,turn=null;
    for(const el of feed.querySelectorAll(messageRows)){
      if(owner?.contains(el)||el.closest(ignoreRow))continue;
      if(el.matches(promptRow)){owner=el;lead=null;turn=null;continue}
      // A wrapper containing a prompt cannot itself own a CODEX badge.
      if(el.querySelector(promptRow)||el.matches('button,[role=button]')||
         getComputedStyle(el).display==='contents'||!el.getClientRects().length)continue;
      const scope=el.closest('[data-virtualized-turn]')||el.closest('[data-virtualized-turn-content]');
      if(scope&&scope!==turn)lead=null;
      turn=scope;
      owner=el;
      next.set(el,lead?'part':'lead');
      lead??=el;
    }
    if(lead)next.set(lead,'latest');
    onChange?.();
    for(const [node,role] of marked){
      if(!next.has(node))node.removeAttribute(replyMark);
      if(role!=='part'&&(!next.has(node)||next.get(node)==='part'))release(node);
    }
    for(const [node,role] of next){
      if(node.getAttribute(replyMark)!==role)node.setAttribute(replyMark,role);
      if(role!=='part'&&(!marked.has(node)||marked.get(node)==='part'))sizes.observe(node);
    }
    marked=next;
  }
  // Ignore token-by-token text updates. React can replace a whole response
  // subtree on completion, so reconcile structural changes before paint.
  const observer=new MutationObserver(changes=>{
    const dirty=new Set();
    for(const change of changes){
      const owner=change.target.closest('['+replyMark+']');
      if(owner&&marked.get(owner)!=='part')dirty.add(owner);
      if(change.type==='attributes'||[...change.addedNodes,...change.removedNodes].some(node=>
        node.nodeType===1&&(node.matches(changedRows)||node.querySelector(changedRows))
      )){
        update();break;
      }
    }
    if(dirty.size)align(dirty);
  });
  return transcript=>{
    if(feed===transcript)return;
    observer.disconnect();sizes.disconnect();
    for(const node of marked.keys()){
      node.removeAttribute(replyMark);
      node.style.removeProperty('--rl-reply-center');
    }
    marked.clear();feed=transcript;
    if(!feed)return;
    update();
    observer.observe(feed,{subtree:true,childList:true,attributes:true,
      attributeFilter:[...new Set(messageRows.match(/data-[a-z-]+/g)),'data-virtualized-turn','hidden','aria-hidden','data-open','data-closing','inert']});
  };
}
export const pageAttributes=['data-app-action-sidebar-project-label','data-app-action-sidebar-thread-title','data-app-action-sidebar-thread-active','data-app-action-sidebar-scroll','data-app-action-sidebar-thread-pinned','data-app-action-sidebar-project-collapsed','data-app-action-sidebar-project-list-id','data-sidebar-destination','data-thread-find-target','data-codex-composer-root','data-thread-composer-backdrop',
  'data-app-shell-main-surface','data-app-shell-titlebar','data-app-shell-main-titlebar','data-slate-sidebar-peeking',...markers.flatMap(([,sel])=>sel.match(/data-[a-z-]+/g))];
function shown(node){
  if(node.closest(inactive))return false;
  // Active page wrappers use display:contents and have no box of their own.
  if(!node.checkVisibility||node.checkVisibility({visibilityProperty:!node.closest('[data-ct-relay-park]')}))return true;
  return node.ownerDocument.defaultView.getComputedStyle(node).display==='contents';
}
function first(scope,selector){
  const node=scope.querySelector(selector);
  if(!node||shown(node))return node;
  return Array.from(scope.querySelectorAll(selector)).find(shown)||null;
}
function moduleId(main,side,transcript){
  if(transcript)return 'chat';
  const found=markers.find(([,sel])=>main.matches(sel)||first(main,sel));
  if(found)return found[0];
  const current=side&&first(side,'[data-sidebar-destination][aria-current=page],[data-sidebar-primary-navigation] [aria-selected=true]');
  const title=first(main,'h1,[role=heading][aria-level="1"]');
  for(const node of [current,title]){
    if(!node)continue;
    const key=identity(node);
    if(key&&sections[key])return key;
    const name=clean(node.getAttribute('aria-label')||node.textContent);
    for(const [id,names] of Object.entries({settings:['设置','settings'],files:['资料空间','library','files'],skills:['技能','skills'],review:['代码审查','code review','review'],search:['搜索','search']}))
      if(names.includes(name))return id;
  }
  return first(main,'[data-codex-composer-root],[data-thread-composer-backdrop]')?'new':'other';
}
// Locate the space owned by Windows, independently of the commands we draw.
const menuLabels=new Map([
  ['文件','file'],['file','file'],['编辑','edit'],['edit','edit'],
  ['视图','view'],['view','view'],['帮助','help'],['help','help']
]);
const barActions='button,[role=menuitem]:not(button),a[href]';
function menuName(node){
  const text=(node.getAttribute('aria-label')||node.textContent).replace(/&|\(&?[FEVH]\)/gi,'').trim();
  return menuLabels.get(text.toLowerCase());
}
const menuBars=[
  '[data-relay-demo-menu]',
  '[class~="h-(--app-shell-application-menu-height)"][class*="--header-tint"]',
  '.h-toolbar-sm[class*="--header-tint"]'
];
export function applicationMenu(doc){
  for(const selector of menuBars){
    for(const node of doc.querySelectorAll(selector)){
      if(!shown(node))continue;
      const rect=node.getBoundingClientRect();
      if(rect.top>=0&&rect.top<=16&&rect.height>=32&&rect.height<=82)return node;
    }
  }
  // A renamed strip may have no menubar role. Check the top edge as well,
  // but require a full-width bar and multiple distinct application headings.
  const candidates=new Set(doc.querySelectorAll('[role=menubar],[data-ct-relay-menu],[class*="--header-tint"]'));
  for(const node of doc.elementsFromPoint?.(80,20)||[])candidates.add(node);
  for(const el of candidates){
    if(el===doc.documentElement||el===doc.body)continue;
    if(el.closest('.ctr-relay,main,aside,'+inactive)||!shown(el))continue;
    for(let bar=el;bar&&bar!==doc.body;bar=bar.parentElement){
      const r=bar.getBoundingClientRect();
      if(r.height>82)break;
      if(r.top>16)continue;
      if(r.width<doc.documentElement.clientWidth*.9||r.height<32||r.top<0)continue;
      const labels=new Set(Array.from(bar.querySelectorAll(barActions),menuName).filter(Boolean));
      if(labels.size>=2)return bar;
    }
  }
  return null;
}

// Only park known headings. Back, forward, caption controls, unrecognized
// commands and the draggable area stay native and retain their click targets.
export function menuSlot(menu,width,brand,custom){
  if(!menu)return null;
  const r=menu.getBoundingClientRect();
  if(r.width<width*.9)return null;
  const right=Math.max(156,parseFloat(getComputedStyle(menu).paddingRight)||0);
  let used=0;
  const items=[];
  for(const el of menu.querySelectorAll(barActions)){
    if(el.closest('[role=menu],dialog,[hidden]')||el.classList.contains('mode'))continue;
    const key=menuName(el);
    if(key&&custom){items.push([el,'native-heading']);continue}
    if(key&&width>=1440)items.push([el,'menu-'+key]);
    used+=(key?(width>=1440?Math.min(155,width*.08):62):el.getBoundingClientRect().width)+12;
  }
  // The sidebar, native navigation and Windows caption compete for the
  // same row. Keep at least 50px per RELAY menu and leave room to drag.
  const available=r.width-brand-right-used;
  const minTabs=custom?4*50:0;
  const command=available-minTabs>=242?'full':available-minTabs>=162?'label':'icon';
  const space=available-({full:242,label:162,icon:90})[command];
  const docked=space>=minTabs;
  return {docked,left:r.left,width:r.width,top:r.top,height:r.height,right,items,used,space,command};
}

// Resolve these controls again at activation, since the composer and sidebar
// can be replaced between opening the dropdown and choosing an item.
export function menuTargets(doc){
  const view=currentView(doc),targets=resolve(view);
  if(!view)return targets;
  const composer=first(view.main,'[data-codex-composer-root],[data-composer-body]');
  for(const [id,selector] of [
    ['model','[data-composer-model-picker]'],
    ['permissions','[data-composer-navigation-target=permissions]'],
    ['reasoning','[data-composer-navigation-target=reasoning]']
  ]){
    const mark=composer&&first(composer,selector);
    const target=mark?.closest('button,[role=button]')||mark?.querySelector('button,[role=button]');
    if(usable(target)&&composer.contains(target)&&shown(target))targets.set(id,target);
  }
  for(const el of view.side?.querySelectorAll('button,[role=button]')||[]){
    if(el.closest('[data-thread-id],[data-app-action-sidebar-thread-row],[data-app-action-sidebar-project-row],[data-project-id]'))continue;
    if(!usable(el)||!shown(el))continue;
    const name=clean(el.getAttribute('aria-label')||el.title||el.textContent);
    if(['打开项目','打开文件夹','open project','open folder'].includes(name))targets.set('openProject',el);
    if(['搜索会话','搜索聊天','search chats','search threads'].includes(name))targets.set('searchThreads',el);
  }
  return targets;
}
export function invokeMenu(id,doc){
  const target=menuTargets(doc).get(id);
  if(!target?.isConnected||!usable(target))return false;
  if(actions.some(([key])=>id===key))return invoke(id,doc);
  if(target.getAttribute('aria-haspopup')==='menu'&&doc.defaultView.PointerEvent){
    if(!target.dispatchEvent(new doc.defaultView.PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,pointerType:'mouse'}))||
       target.getAttribute('aria-expanded')==='true')return true;
  }
  target.click();return true;
}
export function currentView(doc){
  const page=first(doc,'[data-app-shell-active-page=true]')||doc;
  const surface='[data-app-shell-main-surface="default"]';
  const main=first(page,surface)||page.closest?.(surface)||
    first(page,'[data-thread-find-target="conversation"],[data-codex-composer-root],[data-thread-composer-backdrop],[data-settings-panel],[data-scheduled-tasks-main]')?.closest('main,[role=main],[data-app-shell-main-surface]');
  if(!main||!shown(main))return null;
  const shell=main.closest('[data-app-shell-frame]') || doc;
  const sidebar=first(shell,'.app-shell-left-panel:not([data-slate-sidebar-peeking=true])')||
    first(shell,'[data-slate-sidebar-content],.sidebar-navigation,nav[role=navigation]');
  const side=sidebar && !sidebar.contains(main) && !main.contains(sidebar) && !sidebar.closest('[hidden],[inert],[aria-hidden=true],[data-slate-sidebar-peeking=true]') ? sidebar : null;
  const title=first(shell,'[data-app-shell-titlebar]')||first(doc,'[data-app-shell-titlebar]');
  const titleArea=title&&first(title,'[data-app-shell-main-titlebar]');
  // The inline-page-header flag can also be on the entire scroll viewport.
  const content=page!==doc&&main.contains(page)?page:main;
  const transcript=first(content,'[data-thread-find-target="conversation"]');
  const kind=moduleId(content,side,transcript);
  const top=kind==='chat' ? first(content,'[data-thread-header], header[role=banner], header[data-app-shell-inline-page-header]') ||
    first(content,'[data-app-shell-inline-page-header]:not(:has([data-codex-composer-root],[data-thread-find-target]))'):null;
  return {main,side,title,titleArea,top,transcript,kind};
}
// Rows can sit inside separate drag wrappers. Find the last visible thread
// in each project instead of using :last-child (which may be "Show more").
export function projectBranches(side,next){
  const group='[data-app-action-sidebar-project-list-id],[data-project-id]';
  for(const list of side.querySelectorAll(group)){
    if(list.closest('[data-app-action-sidebar-project-collapsed=true],'+inactive))continue;
    let last;
    for(const row of list.querySelectorAll('[data-app-action-sidebar-thread-row],[data-thread-id]')){
      if(row.closest(group)!==list||row.closest('[data-app-action-sidebar-thread-pinned=true]')||
        row.parentElement.closest('[data-app-action-sidebar-thread-row],[data-thread-id]')||!shown(row))continue;
      if(last)next.set(last,'branch');
      last=row;
    }
    if(last)next.set(last,'end');
  }
}
export function resolve(view){
  const targets=new Map();
  if(!view)return targets;
  if(view.side){
    for(const el of view.side.querySelectorAll(navItem+','+heading+', [data-sidebar-section] > div:first-child')){
      if(!usable(el)||el.closest('a[href*="/thread"],a[href*="/local/"],[data-thread-id],[data-conversation-id],[data-sidebar-thread-id],[data-app-action-sidebar-thread-row],[role=treeitem],[data-settings-panel-slug],[data-settings-nav-scroll-container],[data-project-id],[data-sidebar-project-container-id],[data-sidebar-project-destination]'))continue;
      const id=identity(el);
      if(id==='more'&&!el.closest('[data-sidebar-primary-navigation],[data-sidebar-nav-list],[data-sidebar-destination]'))continue;
      if(!id || targets.has(id)||(!el.hasAttribute('data-ct-relay-mirror')&&!(id==='pinned'&&el.closest('[data-ct-relay-fold]'))&&!shown(el)))continue;
      if(id==='projects'||id==='pinned') targets.set(id,el);
      else if(el.matches(navItem) && !el.closest('[role=tree],[data-project-id]')) targets.set(id,el);
    }
  }
  for(const bar of [view.top,view.title]){
    if(!bar)continue;
    for(const el of bar.querySelectorAll(navItem)){
      if(usable(el) && identity(el)==='commands')targets.set('commands',el);
    }
  }
  return targets;
}
export function invoke(id,doc){
  const target=resolve(currentView(doc)).get(id);
  if(!usable(target)||!target.isConnected)return false;
  if(id==='projects'){
    const toggle=target.closest('button,[aria-expanded]')||target.querySelector('button[aria-expanded]');
    if(toggle?.getAttribute('aria-expanded')==='false') toggle.click();
    target.scrollIntoView?.({block:'nearest'});
    (toggle||target).focus?.({preventScroll:true});
  } else if(id==='more'&&target.getAttribute('aria-haspopup')==='menu'&&doc.defaultView.PointerEvent){
    const event=new doc.defaultView.PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,pointerType:'mouse'});
    if(target.dispatchEvent(event)&&target.getAttribute('aria-expanded')!=='true')target.click();
  } else target.click();
  return true;
}

// Status belongs to the row. Never match a conversation title, a timestamp,
// the selected state, or an unread dot as evidence of task completion.
const statusLabels={
  ask:['approval','input','needs approval','needs input','awaiting approval','waiting for input','待批准','待审批','需要批准','等待批准','等待输入','需要输入','待确认'],
  fail:['error','failed','task failed','任务未成功','任务失败','失败'],
  pause:['paused','interrupted','stopped','已暂停','已中断','已停止'],
  queue:['queued','queued for execution','排队中','已排队'],
  run:['working','running','inprogress','in_progress','in progress','workingwithsidechaterror','main chat is working. side chat failed.','主聊天正在运行。侧边聊天未成功。','正在处理','正在运行','执行中','工作中','进行中','处理中'],
  done:['completed','done','finished','已完成','完成'],
  pending:['pending','not started','to do','待处理','待执行','未开始','待办']
};
const stateByLabel=new Map(Object.entries(statusLabels).flatMap(([key,words])=>words.map(word=>[word,key])));
const statusOf=value=>stateByLabel.get(value?.trim().toLowerCase().replace(/[.…]+$/,''));
const indicator='[data-sidebar-indicator]';
const progressArea='[data-thread-summary-card-host],[data-summary-panel-density],[data-summary-panel-variant],[data-above-composer-progress-content],[data-in-progress-fixed-content]';
export const progressAttributes=['data-sidebar-indicator','data-app-action-sidebar-thread-selected','data-app-action-sidebar-thread-id','data-app-action-sidebar-thread-host-id','data-thread-id',
  'aria-busy','aria-checked','aria-valuetext','data-status','data-codex-composer-request','data-codex-approval-surface','data-conversation-id'];
// Text-only changes in status labels don't trigger the shell's structural
// observer. Keep this separate so streamed tokens never refresh the sidebar.
export function trackProgress(schedule){
  const observer=new MutationObserver(schedule);
  let roots=[];
  return model=>{
    const next=model?[model.scroll,...model.areas]:[];
    if(next.length===roots.length&&next.every((root,i)=>root===roots[i]))return;
    observer.disconnect();roots=next;
    for(const root of roots)observer.observe(root,{subtree:true,characterData:true});
  };
}
function sidebarState(row){
  const found=new Set([statusOf(row.dataset.sidebarIndicator),statusOf(row.dataset.status)]);
  if(row.getAttribute('aria-busy')==='true')found.add('run');
  for(const node of row.querySelectorAll(indicator+', [role=status],[aria-label],[title],.sr-only')){
    if(node.closest('[data-thread-title],[data-thread-secondary-title],[hidden],[inert],time,[role=menu]')||
       node.closest('[data-sidebar-indicator] :is(li,[role=listitem])')||
       node.matches('[data-app-action-sidebar-thread-title]'))continue;
    const signal=node.matches(indicator+', [role=status],.sr-only');
    if(!signal&&(node.closest('button:not([data-app-action-sidebar-thread-row],[data-thread-id]),[role=menuitem]')||
      !node.closest(indicator)&&!node.matches('svg,[role=img]')))continue;
    if(signal){
      found.add(statusOf(node.dataset.sidebarIndicator));
      found.add(statusOf(node.dataset.status));
      if(!node.querySelector('[data-thread-title],button,time,ol,ul,[role=list]')&&node.textContent.length<70)found.add(statusOf(node.textContent));
    }
    found.add(statusOf(node.getAttribute('aria-label')));
    found.add(statusOf(node.title));
  }
  return ['ask','fail','pause','queue','run','done'].find(key=>found.has(key));
}
function readSteps(area){
  // Only structured status lists. Ordinary prose and Markdown examples
  // in messages must never be interpreted as the agent's plan.
  for(const list of area.querySelectorAll('ol,ul,[role=list]')){
    if(list.closest('[hidden],[inert],[aria-hidden=true],pre,code,[contenteditable=true],[data-user-message-bubble],.markdown,[data-markdown-text-style]'))continue;
    const items=list.querySelectorAll(':scope > li,:scope > [role=listitem]');
    if(!items.length||items.length>100)continue;
    const steps=[];
    for(const item of items){
      const mark=item.querySelector('.sr-only,[role=status],[aria-checked],input[type=checkbox],[aria-label]');
      const checked=mark?.matches('input[type=checkbox]')?String(mark.checked):mark?.getAttribute('aria-checked');
      const state=statusOf(item.dataset.status)||statusOf(mark?.getAttribute('aria-label'))||
        statusOf(mark?.textContent)||(checked==='true'?'done':checked==='false'?'pending':null);
      if(!['run','done','pending','ask','fail','pause','queue'].includes(state))break;
      const title=Array.from(item.childNodes,n=>n===mark?'':n.textContent).join('').trim().slice(0,160);
      if(!title)break;
      steps.push({title,state});
    }
    if(steps.length===items.length)return steps;
  }
  return [];
}
function reportedCounts(area){
  for(const node of area.querySelectorAll('[aria-valuetext],[role=progressbar],[role=status]')){
    const value=(node.getAttribute('aria-valuetext')||node.getAttribute('aria-label')||'').trim();
    const m=value.match(/^(?:已完成\s*(\d+)\s*\/\s*(\d+)\s*(?:项任务|步)|(\d+)\s*(?:\/|of)\s*(\d+)\s*(?:steps?|tasks?|项任务|步)\s*(?:completed|complete|done|已完成))$/i);
    if(!m)continue;
    const done=Number(m[1]??m[3]),total=Number(m[2]??m[4]);
    if(total>0&&total<=999&&done<=total)return {done,total};
  }
}
function readProgress(row,view,areas){
  const target=row.target;
  let state=sidebarState(target),steps=[],counts=reportedCounts(target);
  for(const area of target.querySelectorAll(indicator)){
    steps=readSteps(area);
    if(steps.length)break;
  }
  if(view?.kind==='chat'){
    const {main,transcript}=view;
    const composer=first(main,'[data-codex-composer-root],[data-composer-body]');
    const request=first(main,'[data-codex-approval-surface]:not([data-codex-approval-surface=false]),[data-codex-composer-request=true]');
    if(request)state='ask';
    else if(state!=='ask'&&composer&&first(composer,'button:is([aria-label="停止"],[aria-label="停止生成"],[aria-label="Stop" i],[aria-label="Stop generating" i],[data-testid="stop-button"])'))state='run';
    if(!steps.length)for(const area of areas){
      counts??=reportedCounts(area);
      steps=readSteps(area);
      if(steps.length)break;
    }
    if(!state){
      const latest=transcript?.querySelector('[data-ct-relay-reply=latest]');
      const turn=latest?.closest('[data-virtualized-turn-content],[data-virtualized-turn]')||latest;
      const final='[data-local-conversation-final-assistant=true],[data-turn-response=answer]';
      const live='[data-turn-response=streaming],[data-turn-response=working]';
      if(turn&&(turn.matches(live)||first(turn,live)))state='run';
      else if(!steps.length&&!counts&&turn&&(turn.matches(final)||first(turn,final)))state='done';
    }
  }
  if(!state&&steps.length)state=steps.every(s=>s.state==='done')?'done':steps.find(s=>s.state!=='done'&&s.state!=='pending')?.state;
  if(steps.length)counts={done:steps.filter(step=>step.state==='done').length,total:steps.length};
  if(state==='done'&&counts&&counts.done<counts.total){steps=[];counts=null}
  return {state:state||'unknown',steps,done:counts?.done||0,total:counts?.total||0};
}

// Keep only snapshots of visited threads, scoped to one renderer activation.
// No DOM references, conversation text, or persistent storage.
export function progressMemory(){
  const entries=new Map();
  return (target,id,active,live)=>{
    if(!id)return live;
    const key=JSON.stringify([target.dataset.appActionSidebarThreadHostId||'',id]);
    const previous=entries.get(key);
    const known=live.state!=='unknown'||live.total>0;
    if(!active){
      if(!previous)return live;
      if(!known)return {...previous,cached:'all'};
      // A fresh status may coexist with an older count. Never carry a
      // previous run's steps into a new state or a different reported count.
      if(!live.total&&previous.total&&live.state===previous.state)
        return {...previous,cached:'steps'};
    }
    if(known){
      entries.delete(key);
      entries.set(key,live);
      if(entries.size>128)entries.delete(entries.keys().next().value);
    }else if(active)entries.delete(key);
    return live;
  };
}

const projectList='[data-app-action-sidebar-project-list-id]';
const projectSection='[data-app-action-sidebar-section]';
export function projectPager(list,section=false){
  if(!list?.matches(section?projectSection:'[data-app-action-sidebar-project-show-all]'))return null;
  for(const target of list.querySelectorAll('button,[role=button]')){
    if(section ? target.closest(projectSection)!==list||target.closest(projectList) : target.closest(projectList)!==list)continue;
    if(target.closest('[data-thread-id],[data-app-action-sidebar-thread-row],[data-app-action-sidebar-project-row],[data-app-action-sidebar-project-create],[data-app-action-sidebar-section-toggle]')||
       !usable(target)||!shown(target))continue;
    const label=(target.getAttribute('aria-label')||target.textContent).trim();
    const less=/^(收起|收起显示|显示更少|减少显示|折叠显示|show less|show fewer)$/i.test(label);
    if(less||/^(展开显示|显示更多|展开更多|加载更多|show more|load more)$/i.test(label)||
       (section&&/^(显示更多项目|展开更多项目|show more projects|show all projects)$/i.test(label)))
      return {target,list,less,expanded:section?less:list.dataset.appActionSidebarProjectShowAll==='true'};
  }
  return null;
}

// Read only the project labels and thread links already rendered in the sidebar.
// Never interpret arbitrary row actions (delete, archive, create) as navigation.
export function directoryModel(side,view,remember){
  const scroll=side.querySelector('[data-app-action-sidebar-scroll]')||side.querySelector('[data-relay-demo-scroll]');
  if(!scroll||!shown(scroll))return null;
  const lists=new Map();
  for(const el of scroll.querySelectorAll('[data-app-action-sidebar-project-list-id]')){
    lists.set(el.dataset.appActionSidebarProjectListId,el);
  }
  const groups=[],sectionEnds=new Map();
  for(const head of scroll.querySelectorAll('[data-app-action-sidebar-project-row],[data-project-id] > button[aria-expanded]')){
    if(!shown(head))continue;
    const demo=head.parentElement.hasAttribute('data-project-id')&&scroll.hasAttribute('data-relay-demo-scroll');
    const label=(head.dataset.appActionSidebarProjectLabel||(demo?head.textContent:head.getAttribute('aria-label'))||'').trim();
    if(!label)continue;
    const list=demo?head.parentElement:lists.get(head.dataset.appActionSidebarProjectId);
    const collapsed=demo?head.getAttribute('aria-expanded')==='false':head.dataset.appActionSidebarProjectCollapsed==='true';
    const toggle=head.matches('button,[role=button]')?head:head.querySelector('button[aria-expanded],[role=button][aria-expanded]');
    const rows=[];
    if(list&&!collapsed){
      for(const row of list.querySelectorAll('[data-app-action-sidebar-thread-row],[data-thread-id]')){
        if(!shown(row)||row.closest('[data-app-action-sidebar-thread-pinned=true]')||row.parentElement.closest('[data-app-action-sidebar-thread-row],[data-thread-id]'))continue;
        const title=(row.dataset.appActionSidebarThreadTitle||row.querySelector('[data-thread-title], [data-app-action-sidebar-thread-title]')?.textContent||
          (demo?row.querySelector('span')?.textContent:'')||'').trim();
        const target=row.matches('a[href],button,[role=button],[role=link],[data-app-action-sidebar-thread-row]')?row:null;
        if(!title||!target||!usable(target))continue;
        rows.push({title,target,current:row.matches('[aria-current=page],[aria-selected=true],[data-app-action-sidebar-thread-active=true],[data-app-action-sidebar-thread-selected=true]')});
      }
    }
    groups.push({label,head,toggle,collapsed,rows,pager:collapsed?null:projectPager(list)});
    const section=head.closest(projectSection);
    if(section&&scroll.contains(section))sectionEnds.set(section,groups.length-1);
  }
  for(const [section,end] of sectionEnds)groups[end].sectionPager=projectPager(section,true);
  const rows=groups.flatMap(g=>g.rows);
  const current=rows.filter(r=>r.current);
  const active=current.length===1&&current[0];
  const title=view?.titleArea?.querySelector('[data-thread-title]')?.textContent.trim();
  const activeId=view?.transcript?.closest('[data-conversation-id]')?.dataset.conversationId;
  const areas=view?.kind==='chat'&&active?Array.from(view.main.querySelectorAll(progressArea)).filter(area=>
    shown(area)&&!area.closest('[data-codex-inactive-chat-pane],[data-environment-setup-progress-content],[data-thread-find-target=conversation]')):[];
  for(const row of rows){
    const id=row.target.dataset.appActionSidebarThreadId||row.target.dataset.threadId;
    const matching=row===active&&(!title||title===row.title)&&(!id||!activeId||id===activeId);
    const live=readProgress(row,matching?view:null,areas);
    row.progress=remember&&(!row.current||matching&&view?.kind==='chat')?
      remember(row.target,id,matching,live):live;
  }
  return groups.some(g=>g.rows.length||g.collapsed&&g.toggle)?{groups,scroll,areas}:null;
}

// Only label the breadcrumb when the sidebar identifies an active project.
export function activeProject(side,model){
  if(!side)return '';
  const current=model?.groups.find(g=>g.rows.some(row=>row.current));
  if(current)return current.label;
  const selected=side.querySelector('[data-app-action-sidebar-project-list-id] :is([data-app-action-sidebar-thread-active=true],[aria-current=page])');
  const id=selected?.closest('[data-app-action-sidebar-project-list-id]')?.dataset.appActionSidebarProjectListId;
  if(!id)return '';
  return Array.from(side.querySelectorAll('[data-app-action-sidebar-project-label]'))
    .find(el=>el.dataset.appActionSidebarProjectId===id)?.dataset.appActionSidebarProjectLabel||'';
}
