// Run only when refreshing the bundled Latin WOFF2 subsets. See TECHNICAL.md.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),css=path.join(root,'src/theme.css');
const fonts=[
  ['chakra-petch','5.3.1','Chakra',[700]],
  ['barlow-condensed','5.3.1','Barlow',[600,700]],
  ['ibm-plex-mono','5.3.2','Plex',[400,500,600]]
];
const marker='/* RELAY bundled type A */',faces=[],licenses=[];
for(const [name,version,family,weights] of fonts){
  const src=path.join(root,'output/type-a','fontsource-'+name+'-'+version);
  const license=fs.readFileSync(path.join(src,'LICENSE'),'utf8').trim();
  if(!license.includes('SIL OPEN FONT LICENSE')||license.includes('*/'))throw Error(name);
  licenses.push('@fontsource/'+name+' '+version+' / Latin WOFF2\n'+license);
  for(const weight of weights){
    const data=fs.readFileSync(path.join(src,'files',name+'-latin-'+weight+'-normal.woff2'));
    if(data.toString('ascii',0,4)!=='wOF2')throw Error(name);
    faces.push('@font-face{font-family:"Relay '+family+'";font-style:normal;font-weight:'+weight+
      ';font-display:swap;src:url(data:font/woff2;base64,'+data.toString('base64')+') format("woff2")}');
  }
}
const notices=licenses.join('\n\n');
fs.writeFileSync(path.join(root,'docs/FONT-LICENSES.txt'),notices+'\n');
const base=fs.readFileSync(css,'utf8').split(marker)[0].trimEnd();
fs.writeFileSync(css,base+'\n\n'+marker+'\n/*!\n'+notices+'\n*/\n'+faces.join('\n')+'\n');
