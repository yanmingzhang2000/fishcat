import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
const root='C:/Users/yanmingzhang/Desktop/Code/fishcat';
const out=path.join(root,'xhs/diary-ep1.mp4');
let chrome;
let finished=false;
const server=http.createServer((req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','*');
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
  const chunks=[]; req.on('data',c=>chunks.push(c)); req.on('end',()=>{
    const buf=Buffer.concat(chunks);
    console.log('[server]',req.method,req.url,buf.length);
    if(buf.length>100000){fs.writeFileSync(out,buf); finished=true; res.end('ok'); console.log('[saved]',out,buf.length); setTimeout(()=>{chrome?.kill();server.close();process.exit(0)},500);}
    else {res.statusCode=400;res.end('small');}
  });
});
server.listen(9996,'127.0.0.1',()=>{
  console.log('[server] listening 9996');
  const profile=path.join(root,'marketing/.chrome-render');
  const url='file:///C:/Users/yanmingzhang/Desktop/Code/fishcat/marketing/_render-ep1.html?render=1&save='+encodeURIComponent('http://127.0.0.1:9996/save');
  chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--disable-extensions','--disable-crash-reporter','--allow-file-access-from-files','--enable-logging=stderr','--v=0','--user-data-dir='+profile,url],{stdio:['ignore','pipe','pipe']});
  chrome.stdout.on('data',d=>process.stdout.write('[chrome] '+d));
  chrome.stderr.on('data',d=>{for(const line of d.toString().split(/\r?\n/)) if(/CONSOLE|encoder|error|gpu/i.test(line)) console.log('[chrome]',line)});
  chrome.on('exit',c=>{console.log('[chrome-exit]',c); if(!finished){server.close();process.exit(2)}});
  setTimeout(()=>{if(!finished){console.log('[timeout] no video saved'); chrome.kill();server.close();process.exit(3)}},180000);
});
