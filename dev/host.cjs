// Read only static JS assets. No processes, live page, CDP, profile or transcript access.
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(__dirname,'../output'),file=path.join(out,'host.json');
const required=['data-thread-find-target','data-app-shell-main-surface','data-codex-composer-root',
 'data-app-action-sidebar-thread-row','data-thread-title','data-user-message-bubble','data-user-message-has-prompt','data-turn-response'];
function findHost(){
 if(process.env.RELAY_WEBVIEW)return path.resolve(process.env.RELAY_WEBVIEW);
 if(process.env.CODEX_MCP_NODE_PATH){
   const resources=path.resolve(path.dirname(process.env.CODEX_MCP_NODE_PATH),'../..');
   const f=path.join(resources,'webview.asar');if(fs.existsSync(f))return f;
 }
 const base=path.join(process.env.ProgramFiles||'C:\\Program Files','WindowsApps');
 try{
  const candidates=fs.readdirSync(base).filter(s=>/^OpenAI\.Codex_\d/.test(s)).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}));
  for(const name of candidates){
   const f=path.join(base,name,'app','resources','webview.asar');if(fs.existsSync(f))return f;
  }
 }catch{}
 throw Error('No Codex resources. Set RELAY_WEBVIEW to the installed webview.asar.');
}
function scan(){
 const archive=findHost(),stat=fs.statSync(archive);
 const version=archive.match(/OpenAI\.Codex_([0-9.]+)/i)?.[1]||'unknown';
 const stamp=[version,stat.size,stat.mtimeMs].join('/');
 const prev=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
 if(prev.stamp===stamp&&JSON.stringify(prev.required)===JSON.stringify(required))return {...prev,changed:false};
 const fd=fs.openSync(archive,'r');
 const read=(start,len)=>{
   if(len<0||len>64*1024*1024||start+len>stat.size)throw Error('Invalid ASAR bounds');
   const b=Buffer.alloc(len);
   if(fs.readSync(fd,b,0,len,start)!==len)throw Error('Truncated resource');
   return b;
 };
 const missing=new Set(required);
 try{
   const bytes=read(0,16),base=8+bytes.readUInt32LE(4);
   const entries=[];
   function collect(folder){
     for(const [name,f] of Object.entries(folder.files)){
       if(f.files)collect(f);
       else if(name.endsWith('.js')&&!f.unpacked&&f.offset!=null)entries.push(f);
     }
   }
   collect(JSON.parse(read(16,bytes.readUInt32LE(12)).toString()));
   for(const f of entries.sort((a,b)=>b.size-a.size)){
     if(!missing.size)break;
     const b=read(base+Number(f.offset),f.size);
     for(const key of missing)if(b.includes(key))missing.delete(key);
   }
 }finally{fs.closeSync(fd)}
 const result={version,stamp,required,missing:[...missing]};
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(file,JSON.stringify(result,null,2));
 return {...result,changed:true};
}
module.exports=scan;
if(require.main===module){
 const r=scan();console.log('Codex',r.version,r.changed?'scanned':'cached','missing',r.missing);
 if(r.missing.length)process.exitCode=1;
}
