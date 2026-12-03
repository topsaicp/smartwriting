import {parseFile} from './files.js';
self.onmessage=async e=>{try{self.postMessage({ok:true,result:await parseFile(e.data.name,e.data.bytes,e.data.baseURL)});}catch(error){self.postMessage({ok:false,error:error.message||'读取失败'});}};
