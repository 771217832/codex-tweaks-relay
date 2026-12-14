// Public page semantics only. Keep names and structural fallbacks in one place.
export const actions = [
  ['new', 'NEW TASK', '新建会话', ['新建会话','新建聊天','新聊天','新建对话','新对话','新建任务','新任务','New chat','New thread','New task','Start new chat','new-chat','new-thread']],
  ['projects','PROJECTS','项目',['项目','项目列表','Projects','Project list','项目工作区']],
  ['schedule','SCHEDULED','定时任务',['定时任务','计划任务','定时','计划','自动化','Scheduled','Automations','Scheduled tasks']],
  ['plugins','PLUGINS','插件',['插件','Plugins','插件市场','Plugin marketplace']],
  ['sites','SITES','站点',['站点','网站','Sites']],
  ['commands','COMMANDS','命令菜单',['命令菜单','打开命令菜单','Command menu','Command palette','Open command menu','Open command palette']],
];
const labels = new Map();
function clean(s) {
  return (s||'').trim().toLowerCase().replace(/\s*[(（]?(?:ctrl|cmd|⌘|alt|shift)[ +⇧⌘].*$/i,'').replace(/\s+/g,' ');
}
for(const [id,,,words] of actions) for(const word of words) labels.set(clean(word),id);
for(const word of ['pinned','pins','已置顶','置顶','置顶会话']) labels.set(word,'pinned');
const navItem = 'button,a[href],[role="button"],[role="link"],[role="tab"],[role="menuitem"]';
const heading = 'h2,h3,h4,[role="heading"],[data-sidebar-section-title],[aria-expanded],summary';
function identity(el) {
  const names=[el.getAttribute('aria-label'),el.title,el.dataset.testid,el.firstElementChild?.tagName==='SPAN'?el.firstElementChild.textContent:null];
  if(el.childElementCount<9 && el.textContent.length<110) names.push(el.textContent);
  for(const candidate of names) {
    const key=labels.get(clean(candidate));
    if(key)return key;
  }
}
function usable(el) {
  return el && !el.matches(':disabled,[aria-disabled=true]') && !el.closest('[hidden],[inert],[aria-hidden=true],dialog,[role="dialog"],[role="menu"]');
}
export function currentView(doc){
  const page=doc.querySelector('[data-app-shell-active-page="true"]') || doc;
  if(page.querySelector('button[data-settings-panel-slug]'))return null;
  const body=page.querySelector('[data-codex-composer-root], [data-thread-find-target="conversation"], [data-thread-composer-backdrop]');
  if(!body || body.closest('[hidden],[inert],[aria-hidden="true"],[data-app-shell-active-page="false"]'))return null;
  const main=body.closest('[data-app-shell-main-surface="default"]') || body.closest('main,[role=main],[data-app-shell-main-surface]');
  if(!main || main.closest('dialog,[role=dialog]'))return null;
  const shell=main.closest('[data-app-shell-frame]') || doc;
  const sidebar=shell.querySelector('.app-shell-left-panel:not([data-slate-sidebar-peeking=true]),[data-slate-sidebar-content],.sidebar-navigation,nav[role=navigation]') ||
    doc.querySelector('.app-shell-left-panel,[data-slate-sidebar-content],.sidebar-navigation,nav[role=navigation]');
  const side=sidebar && !sidebar.contains(main) && !main.contains(sidebar) && !sidebar.closest('[hidden],[inert],[aria-hidden=true],[data-slate-sidebar-peeking=true]') ? sidebar : null;
  const title=doc.querySelector('[data-app-shell-titlebar]');
  const top=main.querySelector('[data-app-shell-inline-page-header], [data-thread-header], header[role=banner]');
  return {main,side,title,top};
}
export function resolve(view){
  const targets=new Map();
  if(!view)return targets;
  if(view.side){
    for(const el of view.side.querySelectorAll(navItem+','+heading+', [data-sidebar-section] > div:first-child')){
      if(!usable(el)||el.closest('a[href*="/thread"],[data-thread-id],[data-conversation-id],[data-sidebar-thread-id],[role=treeitem]'))continue;
      const id=identity(el);
      if(!id || targets.has(id))continue;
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
  } else target.click();
  return true;
}
