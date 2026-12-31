const fs=require('fs'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path');
const out=path.resolve('output/quota'),demo=fs.readFileSync('RELAY.html','utf8');
const css=`
.ctr-directory:not([hidden]){grid-template-rows:46px 38px minmax(0,1fr) auto!important}
.quota{color:#f3ac42;border-top:3px solid #af741a;background:linear-gradient(0deg,#231405,#1c1006);font:500 14px var(--rl-mono);font-variant-numeric:tabular-nums}
.quota header,.qrow,.qacct,.qline{display:flex;align-items:center}
.quota header{height:39px;gap:13px;border-bottom:1px solid #885913;padding:0 9px;font:600 21px var(--rl-din);letter-spacing:.07em}
.quota header b,.qacct b{background:#d0911d;color:#201103;padding:2px 8px;font:600 16px var(--rl-mono)}
.quota header span{margin-left:auto;font:500 13px var(--rl-cn);letter-spacing:.05em}
.quota header i{width:29px;height:13px;transform:skew(-22deg);background:repeating-linear-gradient(90deg,#cb8a1d 0 3px,transparent 3px 7px);margin-right:3px}
.qacct{border-top:1px solid #865615;margin-top:0;height:44px;padding:0 11px;gap:10px;font-weight:600}
.qacct b{font-size:13px;padding:4px}
.qacct span{font-size:12px;color:#cf9234;border:1px solid #785016;padding:1px 6px}
.qacct svg{margin-left:auto;width:18px!important;height:16px!important}
.qrow{gap:12px;margin:0 12px;height:36px}
.qrow label{width:42px;font-size:15px}
.qrow strong{width:46px;text-align:right;color:#ffca65;font-size:20px}
.qrow small{color:#d8a153;font-size:13px}
.qrow .bar{flex:1;height:16px;background:linear-gradient(90deg,#ffb21e var(--v),#533510 var(--v));mask:repeating-linear-gradient(90deg,#000 0 3%,transparent 3% 4%)}
.qrow.first{margin-top:6px}.qrow.last{margin-bottom:6px}
.qrow small:before{content:"↻ ";color:#c68525}
.twins{display:grid;grid-template-columns:1fr 1fr;padding:10px 0}
.dial{text-align:center;position:relative}.dial+.dial{border-left:1px solid #805114}
.dial strong{position:absolute;top:40px;left:0;width:100%;font:700 29px var(--rl-brand-face);color:#ffd17b}
.quota .dial svg{display:block;margin:auto;width:152px!important;height:89px!important;max-width:100%;fill:none;stroke:none}
.dial label{display:block;color:#df9e3b;font-size:13px;margin-top:3px}
.qline{height:56px;gap:12px;padding:0 11px}
.qline>b{font:600 15px/1.14 var(--rl-cn);letter-spacing:.08em;color:#eaa637}
.qline section{flex:1;display:flex;height:34px;align-items:center;border:1px solid #ac731a}
.qline em{font:600 14px var(--rl-din);background:repeating-linear-gradient(#44240124 0 1px,transparent 1px 3px),#d99820;color:#1c1006;align-self:stretch;display:grid;place-items:center;width:40px;letter-spacing:.04em}
.qline strong{margin:auto;font:600 20px var(--rl-mono);color:#ffcb64}
.qline small{font-size:12px;margin-right:6px;color:#dea453}
`;
const dial=(p,n,t)=>{let ticks='';for(let i=0;i<40;i++){ticks+='<path transform="rotate('+(-108+i*216/39)+' 80 72)" d="M80 5v'+(i%5===0?16:11)+'" stroke="'+(i<p*.4?'#ffb41b':'#644316')+'" stroke-width="3"/>'}
return '<div class="dial"><svg width="152" height="89" viewBox="0 0 160 94">'+ticks+'<path d="M35 82 A46 46 0 1 1 125 82" fill="none" stroke="#895d1f"/><text x="80" y="39" fill="#e6a747" font-size="13" text-anchor="middle">'+n+'</text></svg><strong>'+p+'%</strong><label>↻ '+t+' 重置</label></div>'};
const head='<header><b>04</b>QUOTA<span>剩余额度</span><i></i></header>';
const acct='<div class="qacct"><b>RA</b>Richard Anderson<span>PLUS</span><svg width="18" height="16" viewBox="0 0 18 16"><path d="M1 4H17M1 12H17M6 1V7M12 9V15" stroke="currentColor" stroke-width="2"/></svg></div>';
const designs=[head+'<div class="qrow first"><label>5H</label><div class="bar" style="--v:72%"></div><strong>72%</strong><small>02:40</small></div><div class="qrow last"><label>WEEK</label><div class="bar" style="--v:36%"></div><strong>36%</strong><small>12/21</small></div>',head+'<div class="twins">'+dial(72,'5H','02:40')+dial(36,'WEEK','12/21')+'</div>','<div class="qline"><b>剩余<br>额度</b><section><em>5H</em><strong>72%</strong><small>↻02:40</small></section><section><em>WEEK</em><strong>36%</strong><small>↻12/21</small></section></div>'];
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
let board='';
for(let i=0;i<3;i++){
const key='ABC'[i],file=path.join(out,key+'.html');
const html=demo.replace('</body>',()=>'<style>'+css+'</style><script>document.querySelector(".ctr-directory").insertAdjacentHTML("beforeend",'+JSON.stringify('<div class="quota">'+designs[i]+acct+'</div>')+')</script></body>');
fs.writeFileSync(file,html);
const p=await browser.newPage({viewport:{width:1920,height:1080}});await p.goto(pathToFileURL(file).href);await p.evaluate(()=>document.fonts.ready);
if(!await p.locator('.quota').isVisible())throw Error('missing quota');
await p.screenshot({path:path.join(out,key+'.png')});
const clip=await p.screenshot({clip:{x:16,y:630,width:430,height:358}});
board+='<article><h2>'+key+'　'+['分段刻度','双仪表','紧凑状态条'][i]+'</h2><img src="data:image/png;base64,'+clip.toString('base64')+'"></article>';await p.close()
}
const b=await browser.newPage({viewport:{width:1380,height:502}});await b.setContent('<style>body{margin:0;padding:20px 25px;background:#100b06;color:#ffbd51;font:15px "Microsoft YaHei UI";display:flex;gap:20px;flex-wrap:wrap}h2{font-size:20px;font-weight:600;margin:0 0 14px;letter-spacing:2px}img{display:block}footer{color:#d9a55b;letter-spacing:1px}</style>'+board+'<footer>RELAY　/　06 A　　　示例数据　·　5H 为五小时额度，WEEK 为每周额度　·　↻ 为重置时间或日期</footer>');await b.screenshot({path:path.join(out,'comparison.png')})
}finally{await browser.close()}})()

