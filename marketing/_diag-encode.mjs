import http from 'node:http'; import {spawn} from 'node:child_process';
let chrome; let finished=false;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://x'); console.log('[page]',u.searchParams.get('msg')); res.end('ok'); if(u.pathname==='/done'){finished=true; setTimeout(()=>{chrome?.kill(); server.close(); process.exit(0)},200);}});
server.listen(9997,'127.0.0.1',()=>{
 console.log('[server] listening');
 const profile='C:/Users/yanmingzhang/Desktop/Code/fishcat/marketing/.chrome-encode';
 const extra=process.argv.slice(2);
 chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-extensions','--disable-crash-reporter','--allow-file-access-from-files','--enable-logging=stderr','--v=0','--user-data-dir='+profile,...extra,'file:///C:/Users/yanmingzhang/Desktop/Code/fishcat/marketing/_diag-encode.html'],{stdio:['ignore','pipe','pipe']});
 chrome.stdout.on('data',d=>process.stdout.write('[stdout] '+d)); chrome.stderr.on('data',d=>{for(const line of d.toString().split(/\r?\n/)) if(/diag|console|gpu|encoder|codec/i.test(line)) console.log('[stderr]',line)});
 chrome.on('exit',c=>{console.log('[chrome-exit]',c); if(!finished) process.exit(2)});
 setTimeout(()=>{if(!finished){console.log('[timeout] no result'); chrome.kill(); server.close(); process.exit(3)}},20000);
});
