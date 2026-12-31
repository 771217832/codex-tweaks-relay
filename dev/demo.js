import {activate} from '../src/index.js';
const $=s=>document.querySelector(s);
const icons={
 sidebar:'M2 4H22V20H2ZM9 4V20',layout:'M2 4H22V20H2ZM15 4V20',back:'M21 12H3L10 5M3 12L10 19',next:'M3 12H21L14 5M21 12L14 19',
 terminal:'M2 3H22V21H2ZM6 8L10 12L6 16M13 16H18',mic:'M8 11V6A4 4 0 0 1 16 6V11A4 4 0 0 1 8 11M4 11A8 8 0 0 0 20 11M12 19V22',
 pin:'M7 2H17V4H16V10L20 14V16H13L12 23L11 16H4V14L8 10V4H7Z',
 folder:'M2 5H10L13 8H22V21H2Z',doc:'M4 2H14L20 8V22H4ZM14 2V8H20M8 12H16M8 16H16',
 down:'M6 9L12 15L18 9',right:'M9 6L15 12L9 18',
 edit:'M12 22H3V2H14L20 8V12M14 2V8H20M8 12H13M18 14V23M13.5 18.5H22.5'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
for(const key of ['sidebar','layout','back','next','terminal','mic'])$('#'+key).innerHTML=icon(key);
const items=[],groups=['CodexUi','CastleAttack','AgentUI'];
const examples=[
 ['Chart rework','10h',0],['关卡流程优化','4d',1],['RELAY 色阶调整','1d',2],
 ['Header alignment','10h',0],['Detail layout','11h',0],['Tokens audit','2d',0],['Monitor design','2d',0],['Scene preview','3d',0],
 ['图块资源整理','3d',1],['碰撞检测调整','5d',1],['场景高度预览','5d',1],['关卡编辑器快捷键','6d',1],
 ['顶部导航对照','1h',2],['终端字体与字号','1d',2],['项目树间距','2d',2],['SVG 导出配置','3d',2]
];
const sample=[
 ['user','右下角的柱子都糊在一起了。补上网格，填充再亮一点，时间轴先别动。'],
 ['assistant','<p>我先看一下监控面板，确认网格和柱子能不能分开调。</p><details><summary>已查看 1 个文件，编辑了 1 个文件</summary><pre>src/styles/Monitor.css    .usage-grid    .usage-bar</pre></details><p><code>'+icon('doc')+'Monitor.css</code> 里的网格已经拆到底层。竖线按天对齐，横线跟着金额刻度走，柱子的填充单独提亮了。</p>'],
 ['user','没有花费的日期也要占一格，别把中间空的几天挤掉。'],
 ['assistant','<p>已保留全部 30 天。金额为零时只显示网格，悬停仍能读出日期和金额。</p><p>横轴从 07/07 到 08/05，纵轴上限仍是 50 美元。切换日期时，每一列的位置都固定。</p>'],
 ['user','看看 7 月 18 日。那天没有花费，我怕前后两根柱子错了一格。'],
 ['assistant','<details><summary>已运行 1 条命令</summary><pre>npm test -- Monitor</pre></details>复查了相邻三天的数据。7 月 18 日的金额是 $0.00，日期占位保留，前后两根柱子没有偏移。'],
 ['user','填充线的间距再拉大些。所有柱子用同一个颜色，最后一天也不用高亮。'],
 ['assistant','已调整柱子的填充样式，网格线与横轴刻度保持原样。<ul><li><b>填充间距</b>从 2 px 调到 4 px，线宽保留 2 px。</li><li><b>颜色规则</b>移除了最后一天的高亮，所有日期统一使用当前主题色。</li></ul>'],
 ['user','切到钴蓝和荧光绿时，柱子也要跟着主题变。'],
 ['assistant','<details><summary>已编辑 1 个文件，运行了 1 条命令</summary><pre>Monitor.css   ·   npm test -- Monitor   ·   3 / 3</pre></details><p>三个主题现在共用一个颜色变量。切换琥珀、钴蓝和荧光绿时，柱子会随主题更新。</p><p>三套主题的测试都通过了。日期没有偏移，30 天的总金额仍是 $289.48。</p>']
];
for(const [name,age,group] of examples)items.push({name,age,group,pinned:items.length<3,log:items.length?[['user','请继续处理「'+name+'」。'],['assistant','这是 '+groups[group]+' 的本地示例。可以在「···」中切换置顶，或点击左侧 Chart rework 返回详细会话。']]:sample});
let current=items[0],history=[current],position=0;
const folded=new Set(),modal=$('dialog'),options=$('#options'),feed=$('#feed'),field=$('textarea');
function element(tag,txt,cls){const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n}
function choice(label,cb,sub=''){
  const el=element('button',label);
  if(sub)el.append(element('small',sub));
  el.onclick=()=>{modal.close();cb()};options.append(el);
}
function dialog(title,note){
  $('dialog b').textContent=title;options.replaceChildren();
  if(note)options.append(element('p',note));
  if(!modal.open)modal.showModal();
}
function help(title){dialog(title+' · 本地演示','此处展示原生操作的入口。演示页面不会打开外部应用、读取文件或连接账户。')}
function pick(item,remember=true){
  current.draft=field.value;current=item;
  if(remember&&history[position]!==item){history=history.slice(0,++position);history.push(item)}
  field.value=current.draft||'';render();
  feed.scrollTop=0;
  if(innerWidth<=700)$('aside').hidden=true;
}
let nextThread=0;
function row(item,project=false){
 const btn=element('button','','thread');
 btn.dataset.threadId=item.id??='demo-'+nextThread++;
 if(item===current)btn.setAttribute('aria-current','page');
 if(item.pinned&&!project)btn.innerHTML=icon('pin');
 btn.append(element('span',item.name),element('time',item.age));
 btn.onclick=()=>pick(item);
 return btn;
}
function directory(){
 $('#pins').replaceChildren(...items.filter(t=>t.pinned).map(t=>row(t)));
 $('#projects').replaceChildren();
 groups.forEach((name,i)=>{
   const el=element('div');el.dataset.projectId=i;
   const group=element('button','','group'),closed=folded.has(i);
   group.setAttribute('aria-expanded',String(!closed));
   group.innerHTML=icon(closed?'right':'down')+icon('folder')+name+icon('edit');
   group.onclick=e=>{if(e.target.closest('svg')===group.lastElementChild){create(i);return}closed?folded.delete(i):folded.add(i);directory()};
   el.append(group);
   if(!closed){const sub=element('div','','sub');sub.append(...items.filter(t=>t.group===i).map(t=>row(t,true)));el.append(sub)}
   $('#projects').append(el);
 });
}
function render(){
 directory();
 $('.project').innerHTML=icon('folder')+' '+groups[current.group]+'　/　';
 $('.topic').textContent=current.name;
 feed.replaceChildren();
 for(const [role,text,plain] of current.log){
   const el=element('article');el.dataset.messageAuthorRole=role;
   if(plain)el.textContent=text;else el.innerHTML=text;
   if(el.firstElementChild?.tagName==='DETAILS')el.className='working';
   feed.append(el);
 }
 if(!current.log.length)feed.append(element('p','在下方输入一条指令，试用本地会话。'));
}
function create(group=current.group){
 const item={name:'新建会话',age:'刚刚',group,log:[]};items.unshift(item);folded.delete(group);pick(item);field.focus();
}
function togglePin(){current.pinned=!current.pinned;directory()}
function search(){
 dialog('搜索会话');const input=element('input');input.placeholder='输入项目或会话名称';options.append(input);
 input.oninput=()=>{while(options.lastChild!==input)options.lastChild.remove();
   for(const t of items.filter(t=>(t.name+groups[t.group]).toLowerCase().includes(input.value.toLowerCase())))choice(t.name,()=>pick(t),groups[t.group]);
   if(!input.nextSibling)options.append(element('p','没有匹配的会话。'));
 };input.oninput();input.focus();
}
$('#new').onclick=()=>create();
for(const entry of document.querySelectorAll('#window [role=menuitem]'))entry.onclick=()=>help(entry.textContent);
$('#search').onclick=search;
$('#back').onclick=()=>{if(position>0)pick(history[--position],false)};
$('#next').onclick=()=>{if(position<history.length-1)pick(history[++position],false)};
$('#more').onclick=()=>{dialog(current.name);choice(current.pinned?'取消置顶':'置顶',togglePin);choice('搜索会话',search)};
$('#sidebar').onclick=()=>{$('aside').hidden=!$('aside').hidden};
for(const [k,name] of [['pins','置顶'],['projects','项目']]){
 const b=$('#'+k+'Head'),list=$('#'+k);
 b.onclick=()=>{list.hidden=!list.hidden;b.setAttribute('aria-expanded',String(!list.hidden))};
}
for(const [k,name] of Object.entries({open:'在外部打开',terminal:'终端',layout:'侧边面板',attach:'添加附件',access:'访问权限',mic:'语音输入',model:'选择模型',schedule:'定时任务',plugins:'插件',sites:'站点'}))$('#'+k).onclick=()=>help(name);
$('#commands').onclick=()=>{
  dialog('命令菜单');choice('新建会话',()=>create(),'CTRL+N');choice('搜索会话',search);
  choice('定时任务',()=>help('定时任务'));choice('插件',()=>help('插件'));choice('站点',()=>help('站点'));
  choice(current.pinned?'取消置顶':'置顶',togglePin,'CTRL+ALT+P');
  choice('切换侧栏',()=>$('#sidebar').click(),'CTRL+B');
  choice('切换主题',()=>$('#mode').click());
};
$('#close').onclick=()=>modal.close();
document.addEventListener('keydown',e=>{
 if(modal.open||!e.ctrlKey||e.isComposing)return;
 if(e.key.toLowerCase()==='k'){e.preventDefault();$('#commands').click()}
 if(e.key.toLowerCase()==='b'&&document.activeElement!==field){e.preventDefault();$('#sidebar').click()}
});
$('#composer').onsubmit=e=>{
 e.preventDefault();const t=field.value.trim();if(!t)return;
 if(!current.log.length)current.name=t.slice(0,26);
 current.log.push(['user',t,true],['assistant','本地演示已记录这条指令。没有发送给模型，刷新页面后会清除。',true]);
 field.value='';render();feed.scrollTop=feed.scrollHeight;field.focus();
};
field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#composer').requestSubmit()}};
function clock(){const d=new Date();$('time').textContent=d.toLocaleDateString('sv-SE').replaceAll('-','/')+'　'+d.toTimeString().slice(0,8)}
clock();setInterval(clock,1000);render();
const narrow=matchMedia('(max-width:700px)');narrow.onchange=()=>$('aside').hidden=narrow.matches;$('aside').hidden=narrow.matches;
let dispose=null;
function toggle(){
 if(dispose){dispose();dispose=null;$('#mode').textContent='启用主题'}
 else {activate({root:$('#package-root'),onCleanup:f=>{dispose=f}});$('#mode').textContent='停用主题'}
}
$('#mode').onclick=toggle;toggle();
