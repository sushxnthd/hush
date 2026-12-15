import http from 'node:http';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,extname} from 'node:path';
import {spawn} from 'node:child_process';

const root=fileURLToPath(new URL('../.site-dist/',import.meta.url));
const files=new Map();
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.txt':'text/plain','.md':'text/plain','.xml':'application/xml'};
function load(dir,prefix){
  for(const item of readdirSync(dir,{withFileTypes:true})){
    const key=prefix+item.name,file=join(dir,item.name),type=types[extname(item.name)];
    if(item.isDirectory())load(file,key+'/');
    if(item.isFile()&&type)files.set(key,{type,body:readFileSync(file)});
  }
}
load(root,'/');
const host='127.0.0.1',port=48674,origin='http://'+host+':'+port;
const server=http.createServer((req,res)=>{
  const end=code=>{res.writeHead(code);res.end()};
  if(req.headers.host!==host+':'+port)return end(403);
  if(!['GET','HEAD'].includes(req.method))return end(405);
  const path=req.url.split('?')[0];
  const asset=files.get(path.endsWith('/')?path+'index.html':path);
  if(!asset)return end(404);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Type',asset.type);
  res.setHeader('Content-Length',asset.body.length);
  res.end(req.method==='HEAD'?undefined:asset.body);
});
server.on('error',e=>{console.error('Unable to start Hush:',e.code);process.exitCode=1});
server.listen(port,host,()=>{
  const url=origin+'/app/';
  console.log('Hush is available at '+url+'  |  Ctrl+C to close');
  if(process.argv.includes('--open')){
    const [cmd,...args]=process.platform==='win32'?['explorer.exe',url]:[process.platform==='darwin'?'open':'xdg-open',url];
    spawn(cmd,args,{windowsHide:true,stdio:'ignore'}).on('error',()=>console.log('Open the address above in your browser.'));
  }
});
