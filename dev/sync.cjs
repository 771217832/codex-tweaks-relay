/** Windows local development only. Never edit Tweaks state or its build cache. */
const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process'),{setTimeout:sleep}=require('node:timers/promises');
const root=p.resolve(__dirname,'..'), state=p.join(root,'output','sync');
const home=p.join(process.env.LOCALAPPDATA||'','Codex Tweaks');
const dest=p.join(home,'Tweaks','packages','ct-relay'),names=['adapter.js','theme.css','index.js'];
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const initial=['5a3b59f5b91f868cb22b044cb8f5061d4c0b48064e0f704e245e2964a7e9e948','35d9b202fb52d91a9c2395c0c54c45afc7e92d106e0ea351e6384a53273fb587','3adf8cba813e085c516046e1d425a6ef00a4c7b5d1749e79122308db4bc6635a'];
function guard(ok,msg){if(!ok)throw Error(msg)}
function regular(f){
 const s=fs.lstatSync(f);
 guard(!s.isSymbolicLink()&&s.isFile()&&s.size<4*1024*1024,'Unexpected file '+f);
 return fs.readFileSync(f);
}
function snapshot(dir){
 const base=p.join(dir,'src');
 guard(!fs.lstatSync(base).isSymbolicLink(),'Linked src directory');
 return Object.fromEntries(names.map(n=>[n,regular(p.join(base,n))]));
}
const key=s=>names.map(n=>hash(s[n])).join('.');
function atomic(f,bytes){
 const tmp=f+'.'+crypto.randomUUID()+'.tmp';
 fs.writeFileSync(tmp,bytes,{flag:'wx'});fs.renameSync(tmp,f);
}
// Match v3.5.13 fingerprintPackage including sorted file paths and length prefixes.
function fingerprint(dir){
 const files=[];
 function visit(folder){
   for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
     const f=p.join(folder,entry.name),rel=p.relative(dir,f).split(p.sep).join('/');
     guard(!entry.isSymbolicLink(),'Unexpected link in local package');
     if(['.git','node_modules','package.json','package-lock.json'].includes(rel)||entry.name==='.DS_Store')continue;
     if(entry.isDirectory())visit(f);else files.push(rel);
   }
 }
 visit(dir);
 const h=crypto.createHash('sha256');
 for(const file of files.sort()){
   for(const b of [Buffer.from(file),regular(p.join(dir,file))]){
     const size=Buffer.alloc(8);size.writeBigUInt64BE(BigInt(b.length));h.update(size).update(b).update(Buffer.of(0));
   }
 }
 return h.digest('hex');
}
function context(){
 guard(process.platform==='win32'&&p.isAbsolute(home),'Windows LOCALAPPDATA required');
 guard(fs.realpathSync.native(dest).toLowerCase()===dest.toLowerCase(),'Unexpected installation path');
 const manifest=regular(p.join(dest,'package.json')),pkg=JSON.parse(manifest);
 const sourceManifest=regular(p.join(root,'package.json'));
 // The original 0.1.1 dev build predates the MIT metadata. Require an exact
 // match after inserting only that line. Keep verifying the installed hash below.
 const preLicense=hash(manifest)==='175dc2a180d3c439e039d0ba031006d293113fb7bd06dd0e8f2665ba3cba06f6' &&
   manifest.toString().replace('  "version":','  "license": "MIT",\n  "version":')===sourceManifest.toString();
 guard(pkg.name==='ct-relay'&&!pkg.codexTweaks.entrypoints.node&&(manifest.equals(sourceManifest)||preLicense),'Manifest changed. Install matching local ZIP first.');
 const config=json(p.join(home,'State','app-state.json'));
 guard(config.enabled&&config.developerMode&&!config.disabledPackageIDs.includes(pkg.name)&&config.knownPackageIDs.includes(pkg.name),'Enable RELAY and developer mode in Tweaks.');
 const builds=p.join(home,'PackageBuilds');
 const records=fs.readdirSync(builds).map(d=>p.join(builds,d,'active.json')).filter(f=>fs.existsSync(f)&&json(f).packageID===pkg.name);
 guard(records.length===1,'Expected one previously compiled local RELAY package');
 return {active:records[0],manifest:hash(manifest)};
}
function compiled(ctx,wanted){
 const rec=json(ctx.active);
 if(rec.packageID!=='ct-relay'||rec.sourceFingerprint!==wanted||rec.manifestFingerprint!==ctx.manifest||!rec.hasCSS||rec.hasNode)return false;
 guard(/^[a-z0-9.-]+$/i.test(rec.buildDirectoryName)&&!rec.buildDirectoryName.startsWith('.'),'Invalid build folder');
 const dir=p.join(p.dirname(ctx.active),'builds',rec.buildDirectoryName);
 return hash(regular(p.join(dir,'bundle.js')))===rec.rendererFingerprint&&hash(regular(p.join(dir,'bundle.css')))===rec.cssFingerprint;
}
function verify(){
 const host=require('./host.cjs')();
 guard(!host.missing.length,'Host markers missing: '+host.missing.join(', '));
 for(const script of ['build','check','visual'])execFileSync(process.execPath,[p.join(__dirname,script+'.cjs')],{cwd:root,stdio:'inherit',timeout:90000});
}
function replace(dir,from,to){
 for(const n of names){
   if(from[n].equals(to[n]))continue;
   const f=p.join(dir,'src',n);
   guard(regular(f).equals(from[n]),'Concurrent modification: '+n);
   atomic(f,to[n]);
 }
}
function restore(dir,prev,next){
 const current=snapshot(dir);
 for(const n of names)guard(current[n].equals(prev[n])||current[n].equals(next[n]),'External edit detected, preserving '+n);
 replace(dir,current,prev);
}
async function waitBuild(ctx,wanted){
 const deadline=Date.now()+35000;
 do{
   if(compiled(ctx,wanted)){
     await sleep(2400);
     if(compiled(ctx,wanted)&&fingerprint(dest)===wanted)return;
   }
   await sleep(600);
 }while(Date.now()<deadline);
 throw Error('Timed out waiting for Tweaks fingerprint '+wanted.slice(0,12));
}
async function deploy(rollback=false){
 const ctx=context(),before=snapshot(dest),old=fingerprint(dest);
 const lastFile=p.join(state,'last.json'),last=fs.existsSync(lastFile)?json(lastFile):null;
 const source=snapshot(root);
 guard(compiled(ctx,old),'Existing build is stale. Confirm the installed package before syncing.');
 guard(last?last.id===key(before)&&last.fingerprint===old:key(before)===initial.join('.')||key(before)===key(source),'Unknown local edits. Refusing overwrite.');
 if(rollback)guard(last&&last.backup,'No rollback available');
 const target=rollback?snapshot(p.join(state,last.backup)):source;
 if(rollback)guard(key(target)===last.previous,'Backup modified');
 else verify();
 if(key(target)===key(before)){console.log('Already compiled:',old);return}
 guard(rollback||key(snapshot(root))===key(target),'Source changed during checks');
 guard(fingerprint(dest)===old&&context().manifest===ctx.manifest,'Local package changed during checks');
 const backup=Date.now()+'-'+old.slice(0,10);
 fs.mkdirSync(p.join(state,backup,'src'),{recursive:true});
 for(const n of names)fs.writeFileSync(p.join(state,backup,'src',n),before[n],{flag:'wx'});
 const logfile=p.join(home,'Logs','codex-tweaks.log');
 const cursor=fs.existsSync(logfile)?fs.statSync(logfile).size:0;
 try{
   replace(dest,before,target);
   guard(key(snapshot(dest))===key(target),'Source mismatch');
   const wanted=fingerprint(dest);
   await waitBuild(ctx,wanted);
   context();
   if(!rollback){
     const rec=json(ctx.active);
     const css=regular(p.join(p.dirname(ctx.active),'builds',rec.buildDirectoryName,'bundle.css'));
     guard(hash(css)===rec.cssFingerprint,'Invalid CSS bundle');
     atomic(p.join(root,'output','host-bundle.css'),css);
     execFileSync(process.execPath,[p.join(__dirname,'visual.cjs'),'--host-css'],{cwd:root,stdio:'inherit',timeout:90000});
     guard(compiled(ctx,wanted)&&fingerprint(dest)===wanted,'Host changed during CSS verification');
   }
   if(fs.existsSync(logfile)){
     const logs=fs.readFileSync(logfile).subarray(cursor).toString();
     guard(!logs.split(/\r?\n/).some(l=>l.includes('ct-relay')&&/运行失败|编译失败|加载失败/.test(l)),'RELAY runtime error');
   }
   const summary={id:key(target),previous:key(before),backup,fingerprint:wanted,builtAt:json(ctx.active).builtAt};
   atomic(lastFile,JSON.stringify(summary,null,2));
   console.log('Verified Tweaks build',wanted,'backup',backup);
 }catch(error){
   restore(dest,before,target);
   console.error('Restored previous files. Checking previous build.');
   await waitBuild(ctx,old);throw error;
 }
}
function test(){
 const testDir=fs.mkdtempSync(p.join(state,'check-'));
 fs.mkdirSync(p.join(testDir,'src'));
 for(const name of names)fs.writeFileSync(p.join(testDir,'src',name),'old');
 const before=snapshot(testDir),next=snapshot(root);
 replace(testDir,before,next);restore(testDir,before,next);
 guard(key(snapshot(testDir))===key(before),'Restore mismatch');
 let blocked=false;
 try{replace(testDir,next,before)}catch{blocked=true}
 guard(blocked,'Missing conflict protection');
 console.log('PASS: rollback and external edit protection');
}
async function main(){
 fs.mkdirSync(state,{recursive:true});
 const action=process.argv[2]||'status';
 if(action==='test')return test();
 if(action==='status'){const ctx=context();console.log({enabled:true,developer:true,sourceMatches:key(snapshot(dest))===key(snapshot(root)),compiled:compiled(ctx,fingerprint(dest))});return}
 guard(['apply','rollback','watch'].includes(action),'Expected status, apply, rollback or watch');
 let prior='',hwnd;
 do{
   const watch=action==='watch', host=watch?require('./host.cjs')():null;
   if(host?.missing.length)throw Error('Host changed. Check selectors: '+host.missing.join(', '));
   const id=key(snapshot(root)),signature=id+(host?.stamp||'');
   if(prior!==signature){
     await sleep(750);
     if(key(snapshot(root))!==id){if(watch)continue;throw Error('Source changed')}
     const lock=p.join(state,'busy');
     fs.mkdirSync(lock);
     try{
       await deploy(action==='rollback');prior=signature;
       // Capture only after successful verification. Never roll back a good
       // theme because the window is minimized or the optional tools are absent.
       if(process.env.RELAY_CAPTURE!=='0'){
         try{hwnd=require('./capture.cjs').capture({pinned:hwnd})}
         catch(error){console.warn('Screenshot skipped (previous report retained): '+error.message)}
       }
     }
     finally{fs.rmdirSync(lock)}
   }
   if(action!=='watch')return;
   await sleep(2000);
 }while(true);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
