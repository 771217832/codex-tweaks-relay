// Local Windows-only QA. Never fall back to the whole display. No network.
const fs=require('node:fs'), path=require('node:path'),{spawnSync}=require('node:child_process');
const {PNG}=require('pngjs');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'output','client');
const tool=path.join(__dirname,'window_frame.py');
const bundled=path.join(process.env.USERPROFILE||'','.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
const python=process.env.RELAY_PYTHON||(fs.existsSync(bundled)?bundled:'python.exe');
function ensure(ok,msg){if(!ok)throw Error(msg)}
function frame(pinned){
  const proc=spawnSync(python,['-I',tool],{
    cwd:root,env:{...process.env,RELAY_FRAME_PIPE:'1',RELAY_HWND:String(pinned||process.env.RELAY_HWND||'')},timeout:15000,maxBuffer:140*1024*1024,windowsHide:true,
    stdio:['ignore','pipe','pipe']
  });
  if(proc.error)throw Error('Capture process: '+proc.error.code);
  ensure(proc.status===0,'Capture unavailable: '+proc.stderr.toString().trim().slice(-400));
  const buf=proc.stdout;
  ensure(buf.length>=16&&buf.toString('ascii',0,4)==='RLY1','Unexpected frame format');
  const width=buf.readUInt32LE(4),height=buf.readUInt32LE(8),hwnd=buf.readUInt32LE(12);
  ensure(width>=600&&height>=400&&buf.length===16+width*height*4,'Incomplete window frame');
  const data=buf.subarray(16);
  for(let i=0;i<data.length;i+=4){const b=data[i];data[i]=data[i+2];data[i+2]=b;data[i+3]=255}
  return {width,height,data,hwnd};
}
function groups(count,hit,gap=0){
  const result=[];
  for(let n=0;n<count;n++)if(hit(n)){
    const last=result.at(-1);
    if(last&&n-last.end<=gap+1)last.end=n;
    else result.push({start:n,end:n});
  }
  return result.map(r=>({...r,size:r.end-r.start+1}));
}
function geometry({width:w,height:h,data:b}){
  const amber=i=>b[i]>158&&b[i]<=255&&b[i+1]>90&&b[i+1]<=198&&b[i+2]<75&&b[i]>b[i+1]*1.23;
  const bands=groups(h,y=>{
    let hits=0;
    for(let x=0;x<w;x+=4)if(amber((y*w+x)*4))hits++;
    return hits*4>w*.66;
  },2);
  // The docked strip has two uninterrupted amber edges separated by
  // the buttons. Measure only that span so the native menu stays masked.
  const edges=[];
  for(let y=0;y<Math.min(145,h*.12);y++){
    if(!amber((y*w+Math.floor(w/2))*4))continue;
    const span=groups(w,x=>amber((y*w+x)*4)).find(s=>s.size>w*.62&&s.start>w*.08&&s.end<w*.96);
    if(span)edges.push({...span,y});
  }
  const a=edges[0],z=edges.at(-1);
  const docked=a&&z.y-a.y>=25&&z.y-a.y<95&&Math.abs(a.start-z.start)<3&&Math.abs(a.end-z.end)<3;
  const top=docked?{start:a.y,end:z.y,size:z.y-a.y+1,left:a.start,right:a.end}:bands.find(r=>r.start<h*.29&&r.size>=26&&r.size<h*.23);
  ensure(top,'未识别 RELAY 顶栏，未保存画面。请展开工作区、关闭遮挡弹窗。');
  const integrated=!docked&&top.start<8;
  const upper=bands.find(r=>r.start>top.end&&r.start-top.end<top.size*(docked||integrated?3:.5)&&r.size<top.size*.2);
  const lower=bands.find(r=>r.start>h*.68&&r.size<top.size*.2);
  ensure(upper&&lower&&lower.start-upper.end>h*.3,'未识别完整工作区上下边框，未保存画面。');
  const rails=groups(w,x=>{
    let n=0,total=0;
    for(let y=upper.end+1;y<lower.start;y+=4){
      const i=(y*w+x)*4;total++;
      if(Math.abs(b[i]-196)<13&&Math.abs(b[i+1]-134)<13&&Math.abs(b[i+2]-27)<13)n++;
    }
    return total>0&&n/total>.90;
  }).filter(r=>r.size<=Math.max(16,w*.01));
  ensure(rails.length>=2&&rails[0].start<w*.1&&rails.at(-1).end>w*.9,'未检测到 RELAY 两侧外框，未保存画面。');
  const bottom=groups(h,y=>{
    if(y<lower.end+1)return false;
    let hits=0;
    for(let x=0;x<w;x+=4)if(amber((y*w+x)*4))hits++;
    return hits*4>w*.18;
  },3).find(r=>r.size>=top.size*.28&&r.size<=top.size*(docked||integrated?1.65:.95));
  return {top,upper,lower,rails,bottom:bottom||null};
}
// Raw pixels are retained only inside the detected static RELAY controls and
// long frame lines. All other pixels are replaced by coarse, quantized cells.
function mask(image,geo){
  const {data,width:w,height:h}=image,{top,upper,lower,rails,bottom}=geo;
  const x0=rails[0].start,x1=rails.at(-1).end;
  const block=Math.max(32,Math.ceil(top.size*.5)),line=Math.max(6,Math.round(top.size*.085));
  const out=new PNG({width:w,height:h});
  for(let y=0;y<h;y+=line)for(let x=0;x<w;x+=block){
    const xEnd=Math.min(w,x+block),yEnd=Math.min(h,y+line);
    let light=0;
    for(let j=y;j<yEnd;j+=2)for(let k=x;k<xEnd;k+=2)
      if(data[(j*w+k)*4]>119)light++;
    const level=Math.min(4,Math.round(12*light/(Math.ceil((xEnd-x)/2)*Math.ceil((yEnd-y)/2))));
    for(let j=y;j<yEnd;j++)for(let k=x;k<xEnd;k++){
      const i=(j*w+k)*4;
      out.data[i]=28+level*26;out.data[i+1]=16+level*17;out.data[i+2]=6+level*4;out.data[i+3]=255;
    }
  }
  function keep(x,y,right,end){
    for(let row=y;row<=end;row++){
      const i=(row*w+x)*4;
      data.copy(out.data,i,i,i+(right-x+1)*4);
    }
  }
  if(top.left!=null||top.start>=8)keep(top.left??x0,top.start,top.right??x1,top.end);
  for(const r of [upper,lower,bottom].filter(Boolean))keep(x0,r.start,x1,r.end);
  for(const r of rails)keep(r.start,upper.start,r.end,lower.end);
  return out;
}
function write(name,bytes){
  const file=path.join(dir,name),tmp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,bytes,{flag:'wx'});fs.renameSync(tmp,file);
}
function render(info,previous){
  const html=fs.readFileSync(path.join(__dirname,'client.html'),'utf8');
  write('index.html',html.replace('/*CAPTURE*/null',()=>JSON.stringify({info,previous})));
}
function capture({test=false,pinned,preview=false}={}){
  ensure(process.platform==='win32','Windows only');
  const image=frame(pinned);
  ensure(!pinned||pinned===image.hwnd,'Codex window changed; restart the watcher to select again.');
  try{
    const geo=geometry(image);
    fs.mkdirSync(dir,{recursive:true});
    const now=new Date().toISOString(),info={at:now,width:image.width,height:image.height,...geo};
    const file=path.join(dir,'current.png'),meta=path.join(dir,'current.json');
    const safe=mask(image,geo),png=PNG.sync.write(safe);
    let previous=null;
    if(fs.existsSync(meta)&&fs.existsSync(file)){
      const last=JSON.parse(fs.readFileSync(meta,'utf8'));
      if(last.at&&last.top&&Array.isArray(last.rails)){
        previous=last;write('previous.png',fs.readFileSync(file));
      }
    }
    write('current.png',png);write('current.json',JSON.stringify(info,null,2));render(info,previous);
    if(test)write('test-only.png',PNG.sync.write(image));
    if(preview){
      const bytes=PNG.sync.write(image);
      try{
        const view=spawnSync(python,['-I',path.join(__dirname,'preview_window.py')],{
          input:bytes,stdio:['pipe','inherit','inherit'],windowsHide:true
        });
        ensure(view.status===0,'Unable to show preview');
      }finally{bytes.fill(0)}
    }
    console.log('RELAY · Windows Graphics Capture · '+info.width+' × '+info.height+' · header '+geo.top.size+' px · '+geo.rails.length+' rails · footer '+(geo.bottom?.size||'not found'));
    console.log(path.join(dir,test?'test-only.png':'index.html'));
    return image.hwnd;
  }finally{image.data.fill(0)}
}
if(require.main===module){
  try{
    const args=process.argv.slice(2);
    ensure(!args.length||(args.length===1&&['--test-window','--preview'].includes(args[0])),'Use capture.cjs [--test-window | --preview]');
    capture({test:args[0]==='--test-window',preview:args[0]==='--preview'});
  }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={capture,geometry,mask};
