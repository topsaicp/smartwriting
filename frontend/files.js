import {unzipSync,zipSync,strToU8,strFromU8} from 'fflate';
import {XMLParser} from 'fast-xml-parser';
const parser=new XMLParser({ignoreAttributes:true,preserveOrder:true,processEntities:true,trimValues:false,parseTagValue:false});
function paragraphs(xml,tag,textTag){
  if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('文件包含不支持的 XML 定义');
  const nodes=parser.parse(xml),out=[];
  const collect=v=>{if(Array.isArray(v))return v.map(collect).join('');if(v&&typeof v==='object')return Object.entries(v).map(([k,a])=>k===textTag?collect(a):k==='#text'?String(a):collect(a)).join('');return '';};
  const visit=v=>{if(Array.isArray(v)){v.forEach(visit);return;}if(v&&typeof v==='object')for(const [k,a]of Object.entries(v)){if(k===tag){const t=collect(a).trim();if(t)out.push(t);}else visit(a);}};visit(nodes);return out;
}
export async function parseFile(name,bytes,baseURL){
  if(bytes.byteLength>10*1024*1024)throw new Error('单个文件请控制在 10 MB 以内');
  const ext=name.split('.').pop().toLowerCase();let pages=[],unit='段';
  if(['txt','md'].includes(ext)){
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if(text.includes('\0'))throw new Error('请上传 UTF-8 文本文件');
    const parts=text.split(/\n\s*\n/).filter(x=>x.trim());pages=parts.flatMap(x=>{const a=[];for(let i=0;i<x.length;i+=5000)a.push(x.slice(i,i+5000));return a;}).map((text,i)=>({number:i+1,text}));
  }else if(ext==='pdf'){
    const pdfjs=await import(/* @vite-ignore */new URL('vendor/pdf.mjs',baseURL).href);
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.mjs',baseURL).href;
    const task=pdfjs.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:true});
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;task.destroy();},60000);
    try{const pdf=await task.promise;if(pdf.numPages>300)throw new Error('单个 PDF 最多支持 300 页');
      for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i),c=await p.getTextContent();pages.push({number:i,text:c.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim()});p.cleanup();}unit='页';
    }catch(error){
      if(timedOut)throw new Error('PDF 解析超时，请拆分文件后重试');
      if(error?.name==='PasswordException')throw new Error('PDF 已加密，请先解除密码保护再上传');
      throw new Error(error?.message||'PDF 无法解析，请确认文件完整且包含可选中的文字');
    }finally{clearTimeout(timer);await task.destroy();}
  }else if(['docx','pptx'].includes(ext)){
    let size=0;
    const files=unzipSync(new Uint8Array(bytes),{filter:f=>{size+=f.originalSize;if(size>30*1024*1024)throw new Error('解压后文件过大');return ext==='docx'?f.name==='word/document.xml':/^ppt\/slides\/slide\d+\.xml$/.test(f.name);}});
    if(ext==='docx'){
      if(!files['word/document.xml'])throw new Error('不是有效的 DOCX 文件');
      pages=paragraphs(strFromU8(files['word/document.xml']),'w:p','w:t').map((text,i)=>({number:i+1,text}));
    }else{
      unit='张';pages=Object.keys(files).sort((a,b)=>Number(a.match(/slide(\d+)/)[1])-Number(b.match(/slide(\d+)/)[1])).map((k,i)=>({number:i+1,text:paragraphs(strFromU8(files[k]),'a:p','a:t').join('\n')}));
    }
  }else throw new Error('支持 PDF、DOCX、PPTX、TXT 和 Markdown 文件');
  pages=pages.filter(p=>p.text.trim());
  if(!pages.length)throw new Error('未提取到文字。扫描图片或公式图片请先进行 OCR 识别');
  if(pages.length>300||pages.reduce((n,p)=>n+p.text.length,0)>600000)throw new Error('文字过多，请拆分为较小的文件');
  return {title:name.slice(0,200),pages,unit};
}
const xml=s=>s.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
export function docx(title,text){
  return zipSync({
    '[Content_Types].xml':strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels':strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml':strToU8('<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+[title,...text.split('\n')].map(s=>'<w:p><w:r><w:t xml:space="preserve">'+xml(s)+'</w:t></w:r></w:p>').join('')+'<w:sectPr/></w:body></w:document>')
  });
}
