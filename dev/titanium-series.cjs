const fs=require('fs'),{chromium}=require('playwright-core'),path=require('path');
const dark=process.argv.includes('--dark');
const out=dark?'docs/titanium-dark':'docs/titanium';fs.mkdirSync(out,{recursive:true});
const fonts=fs.readFileSync('src/theme.css','utf8').split('/* RELAY bundled type A */')[1];
const symbol=fs.readFileSync('src/index.js','utf8').match(/const symbol='([^']+)/)[1];
const svg=(d,size=21)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">'+d+'</svg>';
const paths=['M4 5H13M4 5V20H19V12M8 16L9 12L19 2L22 5L12 15ZM17 4L20 7','M2 5H10L13 8H22V20H2Z','M4 3H20V21H4ZM4 9H20M10 9V21','M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z','M3 4H8V20H3ZM8 4H13V20H8ZM14 6L18 5L22 19L18 20Z','M4 12H7M10 12H14M17 12H20','M3 12H21M12 3V21','M9 5A3 3 0 0 1 15 5V12A3 3 0 0 1 9 12ZM5 10V12A7 7 0 0 0 19 12V10M12 19V23','M3 12H21M13 4L21 12L13 20','M3 4H21V20H3ZM15 4V20','M4 5L11 12L4 19M12 19H21','M3 8H21M3 16H21M8 4V12M16 12V20'];
const ic=i=>svg('<path d="'+paths[i]+'"/>');
const names=['FLIGHT CONTROL','COMPUTE NODE','EVA MODULE'];
const nav=['新建会话','项目','代码审查','插件','资料空间','更多'];
const en=['NEW TASK','PROJECTS','REVIEW','PLUGINS','LIBRARY','MORE'];
const folders=[['Orbital','轨道参数校验','遥测数据接入','修复坐标系偏差','姿态控制测试'],['AgentUI','钛银主题规范','输入区交互调整','项目树布局'],['EngineLab','推力曲线拟合','导出仿真日志']];
const baseCss=`
*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;--ink:#15222a;--muted:#53636c;--light:#f3f5f5;--accent:#ed5223;--rule:#b5bfc3;--paper:#e0e5e7;--mono:"Relay Plex","Noto Sans SC",sans-serif;--label:"Relay Barlow","Noto Sans SC",sans-serif;background:var(--paper);color:var(--ink);font:500 17px "Noto Sans SC";display:grid;grid-template-rows:78px 1fr 76px}
header,footer,.bar,.brand,.tab,.row,.name,.account,.access,.meta,.entry,.send,.key,.mode,.tools,.msg,.control,.search,.path,.status{display:flex;align-items:center}
header{gap:40px;background:var(--ink);color:#f2f5f6;padding:0 28px}
.brand{gap:15px;font:700 31px 'Relay Chakra';letter-spacing:1.6px;min-width:388px}
.brand svg{width:54px;color:var(--accent)}
.tab{gap:9px;font-size:16px}.tab em,.bar em,.eyebrow{font:600 15px var(--label);letter-spacing:1.7px;opacity:.77}
.search{margin-left:auto;gap:26px;border:1px solid #78838c;padding:8px 14px;font-size:15px}
kbd,time,.num,.ctrl,.status,.step,.serial,.pill,.count,.perm,.meta,.account span{font:500 15px var(--mono)}
time{line-height:1.55;letter-spacing:1.5px}.ctrl{font-size:22px}
main{display:grid;grid-template-columns:410px 1fr;gap:16px;margin:16px 24px 0;min-height:0}
aside,section{display:flex;flex-direction:column;min-height:0;background:var(--light)}
.bar{height:52px;flex-shrink:0;gap:14px;padding:0 18px;border-bottom:1px solid var(--rule);font-size:19px;font-weight:700}
.num{font-weight:600;font-size:18px;color:var(--accent)}
.bar em{font-size:18px}.end{margin-left:auto}
.row{height:42px;gap:17px;padding:0 20px}.row em{margin-left:auto;font:600 15px var(--label);letter-spacing:1.5px}
.sel{background:var(--ink);color:white;box-shadow:inset 5px 0 var(--accent)}
.projects{border-top:1px solid var(--rule);margin-top:9px}
.tree{padding:5px 14px 0}
.name{height:36px;gap:10px;font:600 17px var(--mono);padding:0 9px;background:var(--paper)}
.count{margin-left:auto;font-size:13px}
.thread{padding-left:48px;position:relative;height:32px;line-height:32px;font-size:16px}
.thread:before{content:"";position:absolute;left:18px;width:16px;height:100%;background:linear-gradient(var(--rule),var(--rule)) left/1px 100% no-repeat,linear-gradient(var(--rule),var(--rule)) center/100% 1px no-repeat}
.chosen{background:#d6e0e4;font-weight:700;box-shadow:inset 4px 0 var(--accent)}
.account{margin-top:auto;height:55px;border-top:1px solid var(--rule);padding:0 20px;gap:12px}
.account b{font:600 16px var(--mono)}
.ring{width:26px;height:26px;background:conic-gradient(var(--accent) 72%,var(--rule) 0);mask:radial-gradient(transparent 49%,black 51%);margin-left:auto;border-radius:50%}
.path{font:500 17px var(--mono);gap:16px;border-left:1px solid var(--rule);padding-left:26px;margin-left:10px}
.tools{gap:22px;margin-left:auto;font:500 15px var(--mono)}
.log{padding:10px 30px 0;display:flex;flex:1;flex-direction:column;justify-content:space-evenly}
.msg{align-items:flex-start;gap:24px;position:relative;padding:14px 0;line-height:1.72;font-size:20px;font-weight:400}
.who{width:114px;flex:none;display:flex;flex-direction:column;gap:7px;padding-top:2px}
.who b{font:600 16px var(--mono);letter-spacing:1px}.who time{font:400 13px var(--mono);letter-spacing:1px;color:var(--muted)}
.user{border-top:1px solid var(--rule);font-weight:600}.user:first-child{border:none}
.user .who b{color:#b74011}
.msg p{margin:0 0 8px}.msg p:last-child{margin:0}
.step{color:var(--muted);font-size:16px;margin:6px 0 10px}
.diffs{border:1px solid var(--rule);margin-top:12px;width:810px}
.diffs div{display:flex;gap:22px;align-items:center;padding:8px 16px;font:500 16px var(--mono)}
.diffs div+div{border-top:1px solid var(--rule)}.diffs span{margin-left:auto;color:#217760}.diffs b{color:#b44b28}
.control{margin:14px 22px 20px;padding:0 0 0 18px;border:2px solid var(--ink);height:116px;gap:12px;background:white}
.control>div:first-child{flex:1}
.entry{gap:17px;font-size:20px;height:58px}.entry b{color:var(--accent);font:600 22px var(--mono)}
.access{gap:20px;height:46px;border-top:1px solid var(--rule);font-size:15px}
.send{justify-content:center;gap:12px;align-self:stretch;width:128px;font-size:20px;background:var(--ink);color:white}
footer{padding:0 24px;gap:14px}
.key{flex:1;justify-content:space-between;padding:0 12px;gap:9px;font-size:15px;height:38px;border:1px solid #819098}
.key kbd{font-weight:600;font-size:14px}
.status{gap:12px;min-width:245px;letter-spacing:1.6px;font-size:14px}
.stripes{width:47px;height:16px;transform:skew(-24deg);background:repeating-linear-gradient(90deg,var(--accent) 0 5px,transparent 5px 9px)}
`;
const lightCss=`.t1{--accent:#d34c21;--paper:#cdd4d8;--light:#f6f7f8}
.t1 .bar{height:56px;background:#e7ecee;border-bottom:2px solid var(--ink)}
.t1 section .bar{background:#21313b;color:white}
.t1 .num{font:600 24px var(--label);letter-spacing:1px}
.t1 section .num{color:#ff7541}
.t1 .log{padding-inline:42px}
.t1 .who b{border-left:4px solid currentColor;padding-left:10px}
.t1 .send{background:#ce4315;font-weight:700}
.t1 .key{border:none;border-left:1px solid #87949b}
.t1 .key kbd{background:#253842;color:white;padding:4px 8px}
.t1 .name{background:#e4e9eb}
.t1 .account{background:#dde4e6}
.t1 .step:before{content:"";display:inline-block;width:8px;height:8px;background:#297c88;margin-right:10px}
.t2{--paper:#0e1519;--light:#dce1e1;--ink:#111a1e;--accent:#e94331;--rule:#99a5a8;--muted:#45575e;grid-template-rows:67px 1fr 66px}
.t2 header{background:#dce1e1;color:var(--ink);border-bottom:4px solid #0e1519}
.t2 .search{border-color:#182429}.t2 .brand{font-family:var(--mono);letter-spacing:-1px}
.t2 main{gap:10px;margin:6px 13px 0;grid-template-columns:385px 1fr}
.t2 aside{background:#192328;color:#d9e1e3}
.t2 .bar{background:#b6c2c5;color:#10181b;border:0;font-family:var(--mono)}
.t2 .num{background:#182326;color:white;padding:1px 7px}
.t2 .row{font:500 16px var(--mono);height:44px;border-bottom:1px solid #35454b}
.t2 .sel{color:white;background:#35464e}
.t2 .name{background:#344044}.t2 .thread{font:400 15px/34px var(--mono);height:34px}
.t2 .chosen{background:#deebed;color:#131b1e}
.t2 .account{border-color:#526369}
.t2 .log{background:linear-gradient(90deg,#c4cccd 0 160px,#959fa1 160px 161px,transparent 161px),radial-gradient(#88959638 .8px,transparent 1px) 0 0/14px 14px;padding-inline:22px}
.t2 .msg{font:400 18px/1.75 var(--mono);border-bottom:1px solid #a4b0b1;padding:13px 0;gap:48px}
.t2 .user{border-top:0}.t2 .who b{font-size:15px}.t2 .user .who b{color:#962416}
.t2 .who b:before{content:"[" attr(data-no) "] ";font-size:13px}
.t2 .step{font-size:15px}.t2 .diffs{background:#d3dcdc;border-color:#77848a}
.t2 .control{background:#121c21;color:#e4e8e9;margin:0;border:none;padding-left:24px}
.t2 .access{border-color:#3d505a}.t2 .send{background:#bc3726;flex-direction:column;font:600 19px var(--mono)}
.t2 footer{color:#f9fafa;background:#202c32;padding-inline:15px;border-top:6px solid #0e1519}
.t2 .key{border-color:#526369}.t2 .key kbd{color:#afc9cd}.t2 .status{font-size:13px}
.t2 .sensor{width:36px;height:36px;border-radius:50%;background:radial-gradient(#fff 0 6%,#ff4738 9% 22%,#7a1811 26% 35%,#152127 37% 57%,#667379 59% 62%,#192225 64%);box-shadow:0 0 0 1px #162022}
.t3{--paper:#bec6c9;--light:#eef1ef;--ink:#1b2529;--accent:#f26815;--rule:#a5b0b2;grid-template-rows:82px 1fr 83px}
.t3 header{background:#e2e6e5;color:var(--ink);border-bottom:2px solid var(--ink)}
.t3 .brand{border-right:2px solid #7e8a90}
.t3 .search{background:#273239;color:white}
.t3 aside,.t3 section{border:2px solid #4c585e;box-shadow:0 2px #8f999c}
.t3 main{gap:18px;margin-inline:21px}
.t3 .bar{height:54px;background:#d5dcdd;border-bottom:2px solid #677275}
.t3 .num{background:var(--accent);color:#171c1e;padding:3px 9px;font-weight:600}
.t3 .bar:after{content:"";width:9px;height:9px;background:linear-gradient(135deg,#58676c 41%,#afbabe 42% 55%,#58676c 56%);border-radius:50%;margin-left:7px}
.t3 .row{height:40px}
.t3 .sel{background:#fa731c;color:#161d21;box-shadow:none}
.t3 .log{padding:3px 26px;background:repeating-linear-gradient(0deg,#64757e 0 1px,transparent 1px 16px) left 8px top 8px/6px calc(100% - 16px) no-repeat}
.t3 .msg{font-size:19px}.t3 .who b{border:1px solid #54636b;text-align:center;padding:3px;width:89px}
.t3 .user .who b{background:#253035;color:white}
.t3 .control{margin:6px 14px 9px;gap:9px;background:#b9c1c3;padding:6px;border:1px solid #687577}
.t3 .control>div:first-child{background:#243136;color:white;padding:0 15px}
.t3 .access{border-color:#57676e;color:#edf3f4}
.t3 .send{background:#ff7823;color:#151a1d;font-weight:700;flex-direction:column;border:2px solid #212c31;box-shadow:inset 0 0 0 4px #ff7823,inset 0 0 0 5px #59280b}
.t3 .key{background:#e7ebeb;border:1px solid #536268;box-shadow:0 3px #879398;height:44px}
.t3 .key kbd{border-right:1px solid #879497;padding-right:10px}
.t3 .ring{background:conic-gradient(#187983 72%,#8d999c 0)}
`;
const screen=dark?fs.readFileSync('dev/titanium-dark.css','utf8'):'';
const orbit='<svg width="75" height="58" viewBox="-38 -29 76 58" stroke="currentColor" fill="none" stroke-width="1"><g transform="rotate(18)"><circle r="21"/><ellipse ry="21" rx="10"/><ellipse ry="10" rx="21"/><path d="M-21 0H21 M0 -26V26"/></g><g transform="rotate(-26)" stroke="var(--accent)"><ellipse rx="38" ry="9"/><circle cx="31" cy="-5" r="2.8" fill="var(--accent)"/></g></svg>';
const indicators=['',orbit+'<div>ORBITAL <small>MAIN　 /　 LOCAL</small></div>', '<i class="code"></i><div>ORBITAL　:　MAIN<small>LOCAL SESSION　 /　 0006</small></div>', '<div>ORBITAL　/　MAIN<small>LOCAL WORKSPACE</small></div>'];
function meter(t){
  return '<div class="meter">'+indicators[t]+'<div class="check">12 / 12　PASS<small></small></div></div>';
}
const messages=[
'检查轨道预测模块，先确认近地点高度的计算偏差来自哪里。',
'<p>偏差出现在坐标转换之后。轨道解算使用地心距离，界面把这个数值直接当成了离地高度。</p><div class="step">已检查 3 个文件　 /　 src/orbit/propagate.ts　 ·　 src/ui/Telemetry.tsx</div><p>我会把高度换算放在显示层，保留原始轨道数据，避免影响轨迹预测。</p>',
'可以。单位统一成千米，保留两位小数。补一组低轨测试。',
'<p>已修正近地点和远地点的显示。测试采用半径 6371 km 的球形地球模型，同一组数据在列表和详情页中读数一致。</p><div class="diffs"><div>变更文件　 /　 02 <span>+ 34</span><b>− 08</b></div><div>src/ui/Telemetry.tsx <span>+ 12</span><b>− 08</b></div><div>tests/orbit/altitude.test.ts <span>+ 22</span><b>− 00</b></div></div>',
'如果遥测数据暂时中断，还会显示上一次计算出来的高度吗？',
'<div class="step">已运行　npm test -- orbit　 /　 12 项通过</div><p>会。最后一次有效读数会保留 30 秒，并显示采样时间。超过 30 秒后，高度栏显示「—」。</p><p>数据恢复后，界面会自动更新。已验证短时中断、超时和重新连接三种情况。</p>'];
const mark550=`<div class="brand"><svg class="mark550" viewBox="0 0 228 40" role="img" aria-label="550W" fill="currentColor">
<title>550W</title>
<path id="digit-five" d="M0 0H48V8H10V16H41L48 22V34L42 40H0V32H38V24H0Z"/>
<use href="#digit-five" x="53"/>
<path fill-rule="evenodd" d="M112 0H148L154 6V34L148 40H112L106 34V6ZM116 8V32H144V8Z"/>
<path d="M158 0H169L177 29L187 0H199L209 29L217 0H228L216 40H203L193 12L183 40H170Z"/>
</svg></div>`;
function render(t,frame=false){
const bar=(n,cn,en,end)=>'<div class="bar"><span class="num">0'+n+'</span>'+cn+'<em>'+en+'</em>'+end+'</div>';
return `<!doctype html><meta charset=utf-8><title>T${t} · TITANIUM</title><style>${fonts}\n${baseCss}${dark?screen:lightCss}</style><body class="t${t}${frame?" frame":""}"><header>${frame?mark550:`<div class=brand><svg viewBox="-3 0 64 40"><path fill="currentColor" fill-rule="evenodd" d="${symbol}"/></svg>CODEX_TACTICAL</div>`}${['文件','编辑','视图','帮助'].map((s,i)=>'<div class=tab>'+s+'<em>'+['FILE','EDIT','VIEW','HELP'][i]+'</em></div>').join('')}${dark?meter(t):""}<div class=search>${dark?svg('<circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/>',18):"⌕　"}命令菜单 <kbd>CTRL + K</kbd></div>${t===2?'<div class=sensor></div>':''}<time>2026 / 12 / 17<br>13:24:06　UTC+8</time><div class=ctrl>─　 □　 ×</div></header>
<main><aside>${bar(1,'导航','NAVIGATION','<div class=end>'+ic(11)+'</div>')}${nav.map((s,i)=>'<div class="row '+(i===1?'sel':'')+'">'+ic(i)+s+'<em>'+en[i]+'</em></div>').join('')}
<div class=projects>${bar(2,'项目','PROJECTS','<div class=end>'+ic(6)+'</div>')}</div>
<div class=tree>${folders.map(([g,...items])=>'<div class=name>'+ic(1)+g+'<span class=count>0'+items.length+'</span></div>'+items.map((x,i)=>'<div class="thread '+(x===folders[0][1]?'chosen':'')+'">'+x+'</div>').join('')).join('')}</div>
<div class=account><b>RA</b>　Richard Anderson<div class=ring></div>${ic(11)}</div></aside>
<section>${bar(3,'会话记录','SESSION LOG','<div class=path>'+ic(1)+' Orbital　 /　 <b>轨道参数校验</b> '+ic(5)+'</div><div class=tools>在外部打开　↗ '+ic(10)+ic(9)+'</div>')}
<div class=log>${messages.map((m,i)=>'<div class="msg '+(i%2?'':'user')+'"><div class=who><b data-no="0'+(i+1)+'">'+(i%2?'CODEX':'USER')+'</b><time>13:'+['12:03','12:26','14:09','18:32','21:18','23:51'][i]+'</time></div><div>'+m+'</div></div>').join('')}</div>
<div class=control><div><div class=entry><b>${['','›_','CMD  /','TX　›'][t]}</b>把这组测试结果整理成一份简短的报告。</div><div class=access>${ic(6)} 请求批准　⌄ <span class=end>GPT-5.6　 高　⌄</span>${ic(7)}</div></div><div class=send>${t===1?'发送':t===2?'RUN　↵':'发送 SEND'}${ic(8)}</div></div></section></main>
<footer><div class=status><i class=stripes></i> T${t} / ${names[t-1]}</div>${['CTRL+N 新会话','CTRL+F 查找','CTRL+K 命令菜单','CTRL+P 查找文件','CTRL+` 终端','CTRL+⇧+G 变更','CTRL+, 设置'].map(k=>'<div class=key><kbd>'+k.split(' ')[0]+'</kbd>'+k.split(' ')[1]+'</div>').join('')}<div class=status style="justify-content:end;min-width:190px">${dark?"TITANIUM　/　0"+t:"04　 /　 TITANIUM"}</div></footer></body>`;
}
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{const p=await b.newPage({viewport:{width:1920,height:1080}});
const frameOnly=dark && process.argv.includes('--frame');
for(const i of frameOnly?[2]:[1,2,3]){
const file=out+'/T'+i+(frameOnly?'-B-550W':'');
const html=render(i,frameOnly);
fs.writeFileSync(file+'.html',html);
await p.setContent(html);await p.evaluate(()=>document.fonts.ready);console.log(i,await p.evaluate(()=>[...document.querySelectorAll('body,aside,section,.log,.control')].map(x=>[x.scrollHeight-x.clientHeight,x.scrollWidth-x.clientWidth])));await p.screenshot({path:file+'.png'})}
if(frameOnly)return;
const preview=await b.newPage({viewport:{width:1440,height:270}});await preview.setContent('<body style="margin:0;display:flex">'+[1,2,3].map(i=>'<img width=480 height=270 src="data:image/png;base64,'+fs.readFileSync(out+'/T'+i+'.png').toString('base64')+'">').join(''));await preview.screenshot({path:out+'/compare.png'})}finally{await b.close()}})()

