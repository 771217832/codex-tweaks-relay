// Set NODE_PATH to the directory containing the optional build tools.
const esbuild=require('esbuild'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const manifest=JSON.parse(read('package.json'));
if(manifest.codexTweaks.apiVersion!==3||manifest.codexTweaks.entrypoints.node)throw Error('Unexpected manifest');
function bundle(entry){
 const {outputFiles:out}=esbuild.buildSync({absWorkingDir:root,entryPoints:[entry],bundle:true,write:false,
   format:'iife',platform:'browser',target:'chrome120',supported:{nesting:false},outdir:'out',charset:'utf8',legalComments:'none'});
 return Object.fromEntries(out.map(file=>[path.extname(file.path).slice(1),file.text]));
}
const pack=bundle(manifest.codexTweaks.entrypoints.renderer);
if(!pack.js||!pack.css)throw Error('Missing renderer styles');
const demo=bundle('dev/demo.js');
const html=read('dev/demo.html').replace('<!--STYLE-->',()=>'<style>'+demo.css+'</style>').replace('/*BUNDLE*/',()=>demo.js.replaceAll('</script','<\\/script'));
fs.writeFileSync(path.join(root,'RELAY.html'),html);
console.log('ct-relay '+manifest.version+' compiled, preview ready');
