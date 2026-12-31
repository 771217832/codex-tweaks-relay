const fs=require('fs'),path=require('path'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const colors={};
for(const [value,keys] of Object.entries({
'cbd2d6':'161616 202020 252525 241507',
'e9edf0':'1c1006 211406 211305',
'f7f9fa':'261605 2c1b09 281a0d',
'142836':'211104 ffc45a ffcc69 ffcb62 ffb508TEMP ffcd6e ffe2a1 f7b54c',
'263c48':'f3ac42 e7a540 e2a23d e5a445 efb34e ffbf51',
'4c6170':'b68b42 cd9038 cc994d c6974c e5aa48 dc9f3a cb983c c8974d bc924f',
'344c5a':'c4861b aa711c 87571a 855619 82551c a46917 966119 985f12 895918 ab711c',
'8497a0':'614014 654012 54360d 83591c 805718 97621b 805015 69410f 604019 825518 795019 805414 895814 75501a 785016 a86e19 956315 a76b15',
'ff742e':'ffb508 d0911d ca8a14 e8a020 eaa21e ffbb37',
'd4dde2':'39240c 2c1a07 30200a 2b1a08 30200c 342109',
'b9cbd4':'4b2d08 3c270c 49300f 503311 684417 4c3012 442a0c 492f0c 462b0c',
'bdc8ce':'da9616 d79312 edb445',
'92aab8':'ffbd36 ffce75',
'223e4c0b':'27120321 461b0020',
'243c4e55':'130a0399 10080080 080501b5'
}))for(const k of keys.split(' '))colors[k]=value;
const css=`
body:has(.ctr-relay:not([hidden])){background:#cbd3d8;color:#223644}
body:has(.ctr-relay) [data-ct-relay-menu][class][data-ct-relay-menu]{background:linear-gradient(#f8fafb,#dae1e5 54%,#c2cdd3)!important;box-shadow:inset 0 -3px #253d49}
.ctr-brand svg{fill:#d94c0d!important}
.ctr-relay button[data-action=commands]{background:#1e3442;color:#f6f8fa;box-shadow:inset 5px 0 #ff6b25}
.ctr-relay .ctr-cap,.head[data-ct-relay-head]{background:linear-gradient(#f9fbfc,#cdd7dd)!important}
.ctr-relay .ctr-cap b{background:#fe762f}
.ctr-relay .ctr-nav .ctr-button[aria-pressed=true]{background:#243b49;color:#f1f5f7;box-shadow:inset 5px 0 #ff6f2c}
.ctr-nav .ctr-button[aria-pressed=true]:after{color:#ff823d}
.ctr-directory .ctr-thread[aria-current=page]{background:#c4d2da;color:#172b36;box-shadow:inset 4px 0 #f9651e}
.ctr-directory .ctr-group{color:#203847}
.ctr-directory .ctr-query{background:#f7f9fa}
.ctr-relay .ctr-key kbd{background:#314956;color:#f5f8f9}
.ctr-relay .ctr-key:first-child kbd{background:#ff742e;color:#142836}
.ctr-relay .ctr-info span:first-child{color:#213746}
.ctr-relay .ctr-info span:last-child:after{background:repeating-linear-gradient(90deg,#ed6528 0 4px,transparent 4px 7px)}
#feed{background:#edf1f3}
#feed article{color:#233a48}
#feed article[data-message-author-role=user]{color:#142b39}
#composer label b{color:#cb490d}
#composer .controls button{color:#223c4c}
#composer #send{background:#ff742e!important;color:#142836!important}
#composer textarea{color:#182e3b;caret-color:#e95810}
#composer label{border-bottom:1px solid #a2b1b9}
#composer{box-shadow:inset 0 0 0 2px #405867,inset 5px 0 #405867!important}
.ctr-relay .ctr-key{background:#e1e7ea}
`;
const file=path.resolve('docs/RELAY-06-TITANIUM.html');
const html=fs.readFileSync('RELAY.html','utf8').replace(/#([a-f0-9]{6,8})\b/gi,(m,k)=>colors[k]?'#'+colors[k]:m).replaceAll('color-scheme: dark','color-scheme: light').replaceAll('RELAY  /  06     AMBER','RELAY  /  06     TITANIUM').replace(/<title>.*?<\/title>/,'<title>RELAY 06 · 04 TITANIUM 银白 · 离线概念稿</title>').replace('</head>','<style>'+css+'</style></head>');
fs.writeFileSync(file,html);
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{const p=await b.newPage({viewport:{width:1920,height:1080}});await p.goto(pathToFileURL(file).href);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);await p.screenshot({path:file.replace('.html','.png')});}finally{await b.close()}})()
