import {build} from 'esbuild';
import {mkdir,copyFile,writeFile,rm,lstat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'account-dist');
await mkdir(out,{recursive:true});if((await lstat(out)).isSymbolicLink())throw Error('dist must not be a symbolic link');
// Only remove known, obsolete generated prototype files; user data lives outside dist.
for(const name of ['app.js','styles.css','learning.js','learning.css','sample-data.js','commerce.js','commerce.css','billing-model.js'])await rm(path.join(out,name),{force:true});
await build({entryPoints:[path.join(root,'frontend/main.js'),path.join(root,'frontend/parse-worker.js')],bundle:true,format:'esm',target:'es2022',outdir:out,minify:true,legalComments:'eof'});
await copyFile(path.join(root,'frontend/index.html'),path.join(out,'index.html'));
await copyFile(path.join(root,'frontend/style.css'),path.join(out,'app.css'));
await copyFile(path.join(root,'prototype/favicon.svg'),path.join(out,'favicon.svg'));
await writeFile(path.join(out,'app-config.js'),"window.SCHOLARFLOW_CONFIG={mode:'local'};\n");
await mkdir(path.join(out,'vendor'),{recursive:true});
for(const name of ['pdf.mjs','pdf.worker.mjs'])await copyFile(path.join(root,'node_modules/pdfjs-dist/build',name),path.join(out,'vendor',name));
await copyFile(path.join(root,'node_modules/pdfjs-dist/LICENSE'),path.join(out,'vendor/pdfjs-LICENSE.txt'));
await writeFile(path.join(out,'version.json'),JSON.stringify({version:'1.0.0',mode:'local',billing:false})+'\n');
console.log('Built account frontend in account-dist. Server mode is configured by backend/server.mjs.');
