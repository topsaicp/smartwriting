import {build} from 'esbuild';
import {mkdir,copyFile,writeFile,readFile,lstat,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'dist');
if(process.env.ACCOUNT_APP_URL){const accountURL=new URL(process.env.ACCOUNT_APP_URL);if(accountURL.protocol!=='https:'||accountURL.username||accountURL.password||accountURL.search||accountURL.hash)throw Error('ACCOUNT_APP_URL must be a plain HTTPS app URL');}
await mkdir(out,{recursive:true});if((await lstat(out)).isSymbolicLink())throw Error('dist must not be a symbolic link');
for(const name of await readdir(path.join(root,'prototype')))if(/\.(js|css|html|svg)$/.test(name)&&!['commerce.js','commerce.css','billing-model.js'].includes(name))await copyFile(path.join(root,'prototype',name),path.join(out,name));
await build({entryPoints:[path.join(root,'frontend/hub.js')],bundle:true,format:'iife',target:'es2022',outfile:path.join(out,'hub.js'),minify:true,legalComments:'eof'});
await build({entryPoints:[path.join(root,'frontend/parse-worker.js')],bundle:true,format:'esm',target:'es2022',outdir:out,minify:true,legalComments:'eof'});
await writeFile(path.join(out,'app-config.js'),'window.SCHOLARFLOW_CONFIG='+JSON.stringify({mode:'unconfigured',accountAppUrl:process.env.ACCOUNT_APP_URL||'',previewUrl:'./workspace.html'})+';\n');
const previewPage=(await readFile(path.join(out,'index.html'),'utf8')).replace('./app-config.js?v=3.2.1','./preview-config.js?v=3.2.1').replace('慧策学伴 · 学术写作与课程学习','慧策学伴 · 工作台内容预览');
await writeFile(path.join(out,'workspace.html'),previewPage);
await writeFile(path.join(out,'preview-config.js'),"window.SCHOLARFLOW_CONFIG={mode:'preview'};\n");
await mkdir(path.join(out,'vendor'),{recursive:true});
for(const name of ['pdf.mjs','pdf.worker.mjs'])await copyFile(path.join(root,'node_modules/pdfjs-dist/build',name),path.join(out,'vendor',name));
await copyFile(path.join(root,'node_modules/pdfjs-dist/LICENSE'),path.join(out,'vendor/pdfjs-LICENSE.txt'));
await writeFile(path.join(out,'version.json'),JSON.stringify({version:'3.2.1',publicPreview:'workspace.html',authenticationRequired:true,courses:true,uploads:true,questionBank:true,accountBackend:'available-not-hosted-on-pages',billing:false})+'\n');
console.log('Built unified course, reading, writing and learning workspace in dist.');
