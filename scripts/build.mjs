import {build} from 'esbuild';
import {mkdir,copyFile,writeFile,rm,lstat,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'dist');
await mkdir(out,{recursive:true});if((await lstat(out)).isSymbolicLink())throw Error('dist must not be a symbolic link');
for(const name of ['main.js','app.css','app-config.js','parse-worker.js'])await rm(path.join(out,name),{force:true});
for(const name of await readdir(path.join(root,'prototype'))){
  if(/\.(js|css|html|svg)$/.test(name))await copyFile(path.join(root,'prototype',name),path.join(out,name));
}
// Preserve access to data created in the intervening local-only version.
const personal=path.join(out,'personal');await mkdir(personal,{recursive:true});
await build({entryPoints:[path.join(root,'frontend/main.js'),path.join(root,'frontend/parse-worker.js')],bundle:true,format:'esm',target:'es2022',outdir:personal,minify:true,legalComments:'eof'});
await copyFile(path.join(root,'frontend/index.html'),path.join(personal,'index.html'));
await copyFile(path.join(root,'frontend/style.css'),path.join(personal,'app.css'));
await copyFile(path.join(root,'prototype/favicon.svg'),path.join(personal,'favicon.svg'));
await writeFile(path.join(personal,'app-config.js'),"window.SCHOLARFLOW_CONFIG={mode:'local'};\n");
await mkdir(path.join(personal,'vendor'),{recursive:true});
for(const name of ['pdf.mjs','pdf.worker.mjs'])await copyFile(path.join(root,'node_modules/pdfjs-dist/build',name),path.join(personal,'vendor',name));
await copyFile(path.join(root,'node_modules/pdfjs-dist/LICENSE'),path.join(personal,'vendor/pdfjs-LICENSE.txt'));
await writeFile(path.join(out,'version.json'),JSON.stringify({version:'2.0.0',mode:'integrated-demo',coreRestored:true,analytics:true,billing:'simulated'})+'\n');
console.log('Built preserved core + simulated services + learning analytics in dist.');
