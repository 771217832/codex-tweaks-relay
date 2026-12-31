const fs=require('fs'),path=require('path'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const dir=path.resolve('output/compose-06');
fs.mkdirSync(dir,{recursive:true});
const source=fs.readFileSync('RELAY.html','utf8');
const common=`
#composer{position:relative;padding:0;margin:6px 12px 12px;box-shadow:none!important;background:none!important;font:500 15px var(--rl-mono)}
#composer label{gap:11px;padding:11px 15px;border:0}
#composer textarea{font:400 18px/1.55 var(--rl-cn);color:#ffce75;padding:0;min-height:28px}
#composer .controls{padding:6px 9px;gap:9px;font:500 14px var(--rl-mono)}
#composer button{display:flex;align-items:center;justify-content:center;gap:9px;font:inherit;line-height:22px;white-space:nowrap;padding:3px 10px}
#composer button:hover{outline:1px solid #ffca61;color:#ffe4ac}
#composer #attach{font-size:21px}
#composer #send{font-weight:600;letter-spacing:.06em;background:var(--rl-scan),#e9a327!important;color:#1c1006!important}
#composer #send:hover{filter:brightness(1.2)}
#composer #mic svg{width:18px;height:18px}
#composer .model{margin-left:auto}
#composer .crest{display:flex;align-items:center;gap:12px;letter-spacing:.08em;font:600 16px var(--rl-din)}
#composer .crest span{font:500 13px var(--rl-cn);letter-spacing:.08em}
#composer .crest em{font:500 12px var(--rl-mono);letter-spacing:.07em}
#composer .crest i{flex:1}
#composer b{font:600 18px var(--rl-mono)}
#composer .model span{font:500 12px var(--rl-mono)}
@media(max-width:1100px){#composer .model span,#composer .crest em{display:none}#composer button{padding-inline:5px}#composer .controls{gap:4px}}
`;
const list=[
['A','指令终端','窄铭牌  /  荧光字符  /  暗底输入区',
'<div class="crest"><b>04</b>COMMAND LINE<span>指令输入</span><i></i><em>● READY</em></div>',
`
#composer{border:2px solid #ad741d;background:#201204!important}
#composer .crest{padding:0 10px 0 0;height:27px;background:#372208;border-bottom:1px solid #855819;color:#ffc457}
#composer .crest b{background:var(--rl-scan),#df9d22;color:#1b0f04;padding:0 9px;font-size:15px;line-height:26px}
#composer .crest i{height:7px;background:repeating-linear-gradient(0deg,#71460e 0 1px,transparent 1px 3px)}
#composer .crest em{color:#edb64c}
#composer label{background:repeating-linear-gradient(0deg,transparent 0 3px,#61350716 3px 4px),#130b03}
#composer label b{color:#ffb800;font-size:21px;text-shadow:0 0 7px #d88e21}
#composer textarea{text-shadow:0 0 6px #fc9c132e}
#composer .controls{border-top:1px solid #714711}
#composer #attach{border-right:1px solid #78521d}
#composer #send{min-width:104px}
`],
['B','舰载电报机','独立发送键  /  模块分区  /  机械刻度',
'<div class="plate"><b>TX</b><small>04</small></div>',
`
#composer{display:grid;grid-template-columns:64px minmax(0,1fr) 110px;grid-template-rows:auto 41px;gap:4px;background:#160d05!important}
#composer .plate{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;grid-row:1/3;border:2px solid #ad721c;color:#f2aa36;background:linear-gradient(#382209,#261404)}
#composer .plate b{font:700 29px/1 var(--rl-brand-face)}
#composer .plate small{font-size:15px;letter-spacing:.12em}
#composer .plate:after{content:"";height:10px;width:36px;margin-top:6px;transform:skew(-21deg);background:repeating-linear-gradient(90deg,#c5831d 0 4px,transparent 4px 8px)}
#composer label{background:#211205;border:2px solid #d18b1b;min-height:65px;position:relative}
#composer label:after{content:"";position:absolute;bottom:0;left:0;right:0;height:5px;background:repeating-linear-gradient(90deg,#946019 0 1px,transparent 1px 12px)}
#composer label b{font-size:15px;letter-spacing:.05em;border-right:1px solid #805214;padding-right:14px}
#composer .controls{display:flex;padding:0;gap:4px}
#composer .controls button{border:1px solid #976117;background:#301d07;align-self:stretch}
#composer #send{grid-area:1/3/3/4;display:flex;flex-direction:column;gap:1px;border:2px solid #ffa921;box-shadow:inset 0 0 0 3px #2d1802,inset 0 0 0 5px #ffbf41;font:700 21px var(--rl-din)}
#composer #send span{font:600 13px var(--rl-cn)}
#composer #send svg{width:25px;height:25px;margin-bottom:4px}
@media(max-width:1050px){#composer{grid-template-columns:0 minmax(0,1fr) 82px}#composer .plate{visibility:hidden}}
`],
['C','反显纸带','高亮编辑行  /  齿孔边缘  /  紧凑键位',
'',
`
#composer{background:#241507!important;border-bottom:2px solid #96641a}
#composer label{padding:13px 28px;gap:16px;background:radial-gradient(circle at 7px 6px,#2c1601 2.3px,transparent 2.6px) left top/15px 12px repeat-y,radial-gradient(circle at 7px 6px,#2c1601 2.3px,transparent 2.6px) right top/15px 12px repeat-y,repeating-linear-gradient(0deg,#69370821 0 1px,transparent 1px 4px),#efad36}
#composer label b{background:#251402;color:#ffbc41;font:600 16px var(--rl-mono);padding:3px 10px;letter-spacing:.06em}
#composer textarea{font-weight:500;caret-color:#201101;color:#211402}
#composer textarea::placeholder{color:#744003}
#composer .controls{padding:5px 0 5px 5px}
#composer .controls button{border-right:1px solid #7f5317}
#composer #send{color:#ffc95a!important;background:transparent!important;border:1px solid #dc9622;padding-inline:16px}
#composer #send:hover{background:#4a2c07!important}
`]];
function setup(i){
 const f=document.querySelector('#composer'),t=f.querySelector('textarea'),btn=f.querySelector('#send');
 t.value='保留当前布局，把项目树的连接线加粗一档。';
 f.querySelector('label b').textContent=['>_','MSG','IN / 04'][i];
 if(i===1){
 f.append(btn);btn.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><path d="m3 13 9-9 9 9M3 20l9-9 9 9"/></svg>SEND<span>发送</span>';
 }else btn.textContent=i===0?'发送  ↵':'发送  [↵]';
 f.querySelector('.model span').textContent='MODEL';
 document.querySelector('#feed').scrollTop=1e6;
}
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
let board='';
for(const [i,[key,title,hint,plate,css]] of list.entries()){
const file=path.join(dir,key+'.html');
const html=source.replace('</body>',()=>'<style>'+common+css+'</style><script>document.querySelector("#composer").insertAdjacentHTML("afterbegin",'+JSON.stringify(plate)+');('+setup.toString()+')('+i+')</script></body>');
fs.writeFileSync(file,html);
const page=await browser.newPage({viewport:{width:1920,height:1080}});await page.goto(pathToFileURL(file).href);await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(150);
await page.screenshot({path:path.join(dir,key+'.png')});
await page.setViewportSize({width:1590,height:1000});await page.waitForTimeout(150);
const r=await page.locator('#composer').boundingBox();
const clip=await page.screenshot({clip:{x:r.x-10,y:r.y-10,width:r.width+20,height:r.height+20}});
board+='<section><header><b>'+key+'</b>'+title+'<small>'+hint+'</small></header><img src="data:image/png;base64,'+clip.toString('base64')+'"></section>';await page.close()
}
const b=await browser.newPage({viewport:{width:1260,height:860}});await b.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#100a04;color:#ffc058;font:600 20px "Microsoft YaHei UI"}main{padding:20px 32px 32px}header{display:flex;align-items:center;gap:13px;padding:18px 0 12px}b{font:700 20px Consolas;background:#e6a52d;color:#1c0c01;padding:2px 11px}small{margin-left:auto;font:14px "Microsoft YaHei UI";color:#cc9a4b;letter-spacing:1px}img{width:100%;display:block}section+section{border-top:1px solid #613d11;margin-top:26px}</style><main>'+board+'</main>');await b.locator('main').screenshot({path:path.join(dir,'comparison.png')})
}finally{await browser.close()}})()
