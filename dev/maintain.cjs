// On demand. Checks only by default. --repair permits at most two model calls
// on a NEW, reproducible visual failure. No generated JS or shell is executed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const run=(f,...args)=>execFileSync(process.execPath,[path.join(__dirname,f+'.cjs'),...args],{cwd:root,timeout:120000,stdio:'inherit'});
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const file=path.join(out,'maintenance.json');
const metrics=path.join(out,'visual','metrics.json');
const css=path.join(root,'src','theme.css');
function edit(source,edits){
 if(!Array.isArray(edits)||!edits.length||edits.length>8)throw Error('No bounded patch');
 for(const {find,replace} of edits){
   if(typeof find!=='string'||typeof replace!=='string'||!find||find.length>2048||replace.length>2048||
      source.split(find).length!==2||/url\s*\(|@import|<|\\|@font-face/i.test(replace))throw Error('Unclear or external CSS edit');
   source=source.replace(find,()=>replace);
 }
 return source;
}
function verify(){
 run('build');run('check');
 const start=Date.now();
 try{run('visual');return []}catch(error){
   if(!fs.existsSync(metrics)||fs.statSync(metrics).mtimeMs<start-1)throw error;
   const failure=JSON.parse(fs.readFileSync(metrics)).errors;
   if(!failure?.length)throw error;
   return failure;
 }
}
function propose(errors,attempt){
 const schema=path.join(out,'edits.schema.json'),response=path.join(out,'attempt-'+attempt+'.json');
 fs.writeFileSync(schema,JSON.stringify({type:'object',additionalProperties:false,required:['edits'],properties:{
   edits:{type:'array',items:{type:'object',additionalProperties:false,required:['find','replace'],properties:{find:{type:'string'},replace:{type:'string'}}}}
 }}));
 const input=['You are a CSS reviewer. Return only exact find / replace pairs for src/theme.css.',
  'Fix only the failed RELAY checks. Preserve the amber reference, native functionality and split layout.',
  'No tools, external resources, script or imports. Each find must occur exactly once. Use empty edits if uncertain.',
  'Failing checks: '+JSON.stringify(errors),read('output/visual/metrics.json'),read('src/theme.css')].join('\n');
 const pick=errors.some(x=>x.startsWith('split'))?'split':errors.some(x=>x.startsWith('dark'))?'dark':'light';
 execFileSync('codex.exe',['exec','--ephemeral','--sandbox','read-only','--output-schema',schema,
   '-o',response,'-i',path.join(root,'docs','relay.png'),'-i',path.join(out,'visual',pick+'.png'),'-'],
   {cwd:root,input,timeout:240000,stdio:['pipe','ignore','inherit']});
 return JSON.parse(fs.readFileSync(response)).edits;
}
function main(){
 const host=require('./host.cjs')();
 if(host.missing.length)throw Error('Review host selectors before editing: '+host.missing.join(', '));
 const signature=()=>digest(host.stamp+['src/theme.css','src/index.js','src/adapter.js','dev/demo.html','dev/demo.js','dev/visual.cjs','dev/report.html','dev/check.cjs','dev/build.cjs','dev/pnpm-lock.yaml','package.json'].map(read).join('\0'));
 const key=signature(),last=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
 if(last.passed===key&&!process.argv.includes('--force'))return console.log('Unchanged · no tests or model calls');
 let errors=verify();
 if(errors.length){
   if(!process.argv.includes('--repair'))throw Error('Failed visual checks. Nothing deployed.');
   if(last.attempted===key)throw Error('Already attempted for these sources. Manual review needed.');
   fs.writeFileSync(file,JSON.stringify({attempted:key}));
   const original=read('src/theme.css');
   let current=original;
   fs.writeFileSync(path.join(out,'original-'+key.slice(0,12)+'.css'),original);
   try{
     for(let i=1;errors.length&&i<=2;i++){
       const candidate=edit(current,propose(errors,i));
       if(current!==read('src/theme.css'))throw Error('Concurrent CSS change');
       fs.writeFileSync(css,candidate);current=candidate;
       errors=verify();
     }
     if(errors.length)throw Error('No passing candidate');
   }catch(error){
     if(current===read('src/theme.css')&&current!==original){fs.writeFileSync(css,original);run('build')}
     throw error;
   }
   console.log('Passing candidate in workspace only. Review git diff before applying.');
 }
 fs.writeFileSync(file,JSON.stringify({passed:signature(),version:host.version}));
 console.log('Verified '+host.version);
}
if(require.main===module){
 const lock=path.join(out,'sync','busy');
 fs.mkdirSync(path.dirname(lock),{recursive:true});
 fs.mkdirSync(lock);
 try{main()}catch(e){console.error(e.message);process.exitCode=1}finally{fs.rmdirSync(lock)}
}
module.exports=edit;
