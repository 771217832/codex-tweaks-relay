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
 for(const id of ['schedule','sites','plugins','commands']){click('[data-action='+id+']');assert.ok($('dialog').open);click('#close')}
 click('#projectsHead');click('[data-action=projects]');assert.equal($('#projects').hidden,false);
 click('[data-action=new]');assert.equal($('.topic').textContent,'新建会话');
 $('textarea').value='<test> 中文';click('#send');assert.equal($('#feed article').textContent,'<test> 中文');
 click('#back');assert.equal($('.topic').textContent,'Chart rework');
 click('#more');click('#options button');assert.equal($('#pins').children.length,2);
 click('#more');click('#options button');assert.equal($('#pins').children.length,3);
 $('#sites').remove();await wait();assert.ok($('[data-action=sites]').disabled);
 w.innerWidth=760;w.dispatchEvent(new w.Event('resize'));await wait();
 assert.ok($('.ctr-relay').hidden);assert.equal($('[data-ct-relay-mirror]'),null);
 w.innerWidth=1920;w.dispatchEvent(new w.Event('resize'));await wait();
 assert.equal($('.ctr-relay').hidden,false);
 for(let i=0;i<2;i++){
 click('#mode');assert.equal($('.ctr-relay'),null);assert.equal($('[data-ct-relay-main],[data-ct-relay-side],[data-ct-relay-mirror],[data-ct-relay-head]'),null);
 click('#mode');assert.equal(d.querySelectorAll('.ctr-top').length,1);
 }
 if(errors.length)throw errors[0];console.log('OK: launch, commands, sidebar, compose, pin, missing target, small window, cleanup × 2');
})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exitCode=1}).finally(()=>w.close());
