# -*- coding: utf-8 -*-
import io, sys

path = r'C:\Users\maggie.zhang\Desktop\code\fishcat\website\index.html'
src = io.open(path, encoding='utf-8').read()

MODULE = r'''
// ===== 开场动画：敲键盘 → 猫从右边探头 → 走到中间坐下求摸摸 =====
const INTRO = { active:false, pending:false, startAt:0, lastHeartAt:0, ended:false };
function introAllowed(){
  if (location.search.indexOf('intro=1')>=0){ try { sessionStorage.removeItem('moyu_intro_played'); } catch(e){} }
  else if (location.search.indexOf('nointro')>=0) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { if (sessionStorage.getItem('moyu_intro_played')) return false; } catch(e){}
  return true;
}
INTRO.pending = introAllowed();
function easeOut(k){ k=Math.max(0,Math.min(1,k)); return 1-Math.pow(1-k,3); }
function easeInOut(k){ k=Math.max(0,Math.min(1,k)); return k<0.5 ? 4*k*k*k : 1-Math.pow(-2*k+2,3)/2; }
function introGeo(){
  var s = sizeScale*(W<=640?0.72:1);
  return { s:s, cx:Math.round(W*0.5), baseY:H-GROUND_PAD+10, kbW:230*s };
}
function startIntro(){
  if (!INTRO.pending) return;
  INTRO.pending=false; INTRO.active=true; INTRO.startAt=performance.now()+350;
  try { sessionStorage.setItem('moyu_intro_played','1'); } catch(e){}
}
function skipIntro(){ if (INTRO.active) endIntro(); }
function endIntro(){
  if (INTRO.ended) return;
  INTRO.ended=true; INTRO.active=false;
  cat.bubble=null; cat.bubbleT=0;
  cat.x=Math.round(W*0.5); cat.y=H-GROUND_PAD; cat.dir=1;
  setPose('sit'); cat.happy=1600;
  setTimeout(function(){ say('点我一下试试',3600); },420);
}
function drawIntroCat(now,x,pose,opts){
  opts=opts||{};
  var sv={x:cat.x,y:cat.y,pose:cat.pose,dir:cat.dir,blink:cat.blink,happy:cat.happy,bubble:cat.bubble,bubbleT:cat.bubbleT};
  cat.x=Math.round(x); cat.y=(H-GROUND_PAD)-(opts.lift||0);
  cat.pose=pose; cat.dir=opts.dir||1; cat.blink=!!opts.blink;
  cat.happy=opts.happy?1200:0; cat.bubble=null; cat.bubbleT=0;
  drawCat(now);
  cat.x=sv.x; cat.y=sv.y; cat.pose=sv.pose; cat.dir=sv.dir;
  cat.blink=sv.blink; cat.happy=sv.happy; cat.bubble=sv.bubble; cat.bubbleT=sv.bubbleT;
}
function drawIntroKeyboard(g,t,alpha){
  var s=g.s, cx=g.cx, base=g.baseY, w=g.kbW, h=36*s, backW=w*0.86;
  ctx.save(); ctx.globalAlpha*=alpha;
  ctx.fillStyle='#e8e0d0';
  ctx.beginPath();
  ctx.moveTo(cx-backW/2,base-h); ctx.lineTo(cx+backW/2,base-h);
  ctx.lineTo(cx+w/2,base); ctx.lineTo(cx-w/2,base);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#b8ac93'; ctx.lineWidth=1.5; ctx.stroke();
  var rows=3, cols=12, seed=Math.floor(t/140);
  for (var rI=0;rI<rows;rI++){
    var rw=backW-(backW-w)*(rI/2);
    var ry=base-h+5*s+rI*10*s;
    var rx0=cx-rw/2+6*s;
    for (var cI=0;cI<cols;cI++){
      var kw=(rw-12*s)/cols;
      var active=Math.floor(Math.abs(Math.sin(rI*127.1+cI*311.7+seed*74.7))*43758.55)%9===0;
      ctx.fillStyle=active?'#fff8ee':'#cfc4ab';
      ctx.fillRect(rx0+cI*kw,ry,kw-2*s,7*s);
    }
  }
  ctx.restore();
}
function drawIntroHand(img,x,y,rot,scale,alpha,fallbackDown){
  var s=scale*sizeScale;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.globalAlpha*=alpha;
  ctx.translate(x,y); ctx.rotate(rot);
  if (img && img.complete && img.naturalWidth){
    ctx.drawImage(img,-900*s,-610*s,img.width*s,img.height*s);
  } else {
    ctx.fillStyle='#f3dcc6'; ctx.strokeStyle='#8a5a45'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.ellipse(0,0,26,20,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    for (var fi=0;fi<4;fi++){
      var fx=-18+fi*12;
      ctx.beginPath();
      if (fallbackDown) ctx.rect(fx-5,6,10,26); else ctx.rect(fx-5,-30,10,20);
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.imageSmoothingEnabled=true;
}
function drawIntro(now){
  var t=now-INTRO.startAt;
  if (t<0) return;
  if (t>=7300){ endIntro(); return; }
  var g=introGeo(), s=g.s;
  var appear=easeOut(Math.min(1,t/600));
  var walkK=easeInOut((t-2200)/1300);
  var hopK=Math.max(0,Math.min(1,(t-3500)/260));
  var petIn=easeInOut((t-4400)/700);
  var petT=Math.max(0,t-5100);
  var fadeK=Math.max(0,Math.min(1,(t-6800)/500));

  ctx.save();
  if (fadeK>0) ctx.globalAlpha=1-fadeK;

  // 显示器
  if (appear>0){
    ctx.save(); ctx.globalAlpha*=appear;
    var monW=300*s, monH=180*s, monX=g.cx-monW/2, monY=g.baseY-244*s+(1-appear)*14;
    ctx.fillStyle='#5b6ea8';
    ctx.fillRect(g.cx-26*s,monY+monH-4,52*s,28*s);
    ctx.fillRect(g.cx-60*s,monY+monH+22,120*s,10*s);
    ctx.fillStyle='#0e1526';
    roundRect(monX,monY,monW,monH,10*s); ctx.fill();
    ctx.strokeStyle='#39456e'; ctx.lineWidth=2; roundRect(monX,monY,monW,monH,10*s); ctx.stroke();
    var scrX=monX+10*s,scrY=monY+10*s,scrW=monW-20*s,scrH=monH-20*s;
    var grad=ctx.createLinearGradient(0,scrY,0,scrY+scrH);
    grad.addColorStop(0,'#16203c'); grad.addColorStop(1,'#1d2b52');
    ctx.fillStyle=grad; roundRect(scrX,scrY,scrW,scrH,6*s); ctx.fill();
    var winW=scrW*0.62,winH=scrH*0.55,winX=scrX+(scrW-winW)/2,winY=scrY+(scrH-winH)/2;
    ctx.fillStyle='#2b3a6b'; roundRect(winX,winY,winW,winH,5*s); ctx.fill();
    ctx.fillStyle='#39456e'; roundRect(winX,winY,winW,14*s,5*s); ctx.fill();
    ctx.fillStyle='#ff9f43'; ctx.fillRect(winX+6*s,winY+5*s,4*s,4*s);
    ctx.fillStyle='#ffd76e'; ctx.fillRect(winX+13*s,winY+5*s,4*s,4*s);
    ctx.fillStyle='#8fd0ff'; ctx.fillRect(winX+8*s,winY+22*s,winW-16*s,4*s);
    ctx.fillStyle='#56679f'; ctx.fillRect(winX+8*s,winY+32*s,winW-44*s,4*s);
    ctx.restore();
  }

  // 猫：键盘右侧探头 → 走到中间（键盘后面）
  if (t>=1500 && t<3500){
    var startX=g.cx+g.kbW/2+46*s;
    var behindX = t<2200 ? startX : startX-(startX-g.cx)*walkK;
    drawIntroCat(now,behindX,t<2200?'sit':'walk',{dir:-1,blink:(t%3400)<130});
  }
  drawIntroKeyboard(g,t,t<1500?appear:1);

  // 弹到键盘前，坐好
  if (t>=3500){
    var hop=t<3760 ? Math.sin(hopK*Math.PI)*14*s : 0;
    drawIntroCat(now,g.cx,'sit',{dir:1,blink:(t%3400)<130,happy:t>5800,lift:hop});
  }

  // 打字的左手（一直轻轻敲）
  var kbTop=g.baseY-40*s;
  if (t>=300){
    var bobL=Math.sin(t/130)*3.2*s;
    drawIntroHand(PIXEL_HAND.img,g.cx-74*s,kbTop-8*s+bobL,Math.PI,0.052,1,true);
  }

  // 右手：打字 → 伸手摸头 → 收回
  var headX=g.cx+30*s, headY=g.baseY-118*s;
  var handX,handY,handAlpha=1;
  if (t<4400){
    if (t>=300){
      var bobR=Math.sin(t/130+Math.PI)*3.2*s;
      handX=g.cx+74*s; handY=kbTop-8*s+bobR;
    }
  } else if (t<5100){
    var p=petIn;
    handX=g.cx+74*s+(headX+6*s-(g.cx+74*s))*p;
    handY=(kbTop-8*s)+((headY-46*s)-(kbTop-8*s))*p - Math.sin(p*Math.PI)*36*s;
  } else if (t<5900){
    handX=headX+6*s+Math.sin(petT/380)*12*s;
    handY=headY-40*s+Math.cos(petT/190)*2*s;
  } else if (t<6600){
    var q=easeInOut((t-5900)/700);
    handX=headX+6*s+(W*0.8-(headX+6*s))*q;
    handY=(headY-40*s)+(-120*s-(headY-40*s))*q;
    handAlpha=1-q*0.4;
  }
  if (handX!==undefined) drawIntroHand(PIXEL_HAND.img,handX,handY,0.35,0.075,handAlpha,false);

  // 求摸摸气泡
  if (t>=3760 && t<5900){
    var svx=cat.x, svy=cat.y;
    cat.x=g.cx; cat.y=H-GROUND_PAD;
    if (!cat.bubble) say('求摸摸～',3000);
    drawBubble();
    cat.x=svx; cat.y=svy;
  } else { cat.bubble=null; cat.bubbleT=0; }

  drawHearts();
  ctx.restore();
}
function updateIntro(now,dt){
  for (var i=hearts.length-1;i>=0;i--){
    var p=hearts[i]; p.y+=p.vy*dt/16; p.life-=dt/1400;
    if (p.life<=0) hearts.splice(i,1);
  }
  var t=now-INTRO.startAt;
  if (t>=5100 && t<5900 && now-INTRO.lastHeartAt>620){
    INTRO.lastHeartAt=now;
    var g=introGeo();
    spawnParticle(g.cx+44*g.s,g.baseY-160*g.s,pick(['♥','♡']));
  }
}
function drawHearts(){
  for (var i=0;i<hearts.length;i++){
    var p = hearts[i];
    ctx.globalAlpha = Math.max(0,p.life);
    ctxText(p.txt,p.x,p.y,'#ff6b9d',15);
    ctx.globalAlpha = 1;
  }
}
'''

def rep(old, new, must=True):
    global src
    if old not in src:
        if must:
            print('MISSING:', old[:80].replace('\n','\\n'))
            sys.exit(1)
        return
    src = src.replace(old, new, 1)

# 1) 开场动画模块插在存档逻辑前
rep('// 存档\nfunction loadSave(){', MODULE + '\n// 存档\nfunction loadSave(){')

# 2) loadSave 里的新手提示延后（交给开场动画结尾触发）
rep("companion.onboardingDone = true; setTimeout(function(){ say('点我一下试试', 3600); }, 700);",
    "companion.onboardingDone = true; if (!INTRO.pending) setTimeout(function(){ say('点我一下试试', 3600); }, 700);")

# 3) 载入后启动开场动画
rep("loadSave();\naddEventListener('beforeunload',saveNow);",
    "loadSave();\nstartIntro();\naddEventListener('beforeunload',saveNow);")

# 4) update 循环：开场期间只跑动画本身
rep("  lastFrame = now;\n  if (pointerSeen) refreshPointerUI(lastMouse.x,lastMouse.y);",
    "  lastFrame = now;\n  if (INTRO.active){ updateIntro(now,dt); return; }\n  if (pointerSeen) refreshPointerUI(lastMouse.x,lastMouse.y);")

# 5) draw：开场期间画开场场景
rep("  if (!hidden){\n    drawDecoCats(now);",
    "  if (INTRO.active){ drawIntro(now); return; }\n  if (!hidden){\n    drawDecoCats(now);")

# 6) 爱心绘制抽出复用
rep("""  for (var i=0;i<hearts.length;i++){
    var p = hearts[i];
    ctx.globalAlpha = Math.max(0,p.life);
    ctxText(p.txt,p.x,p.y,'#ff6b9d',15);
    ctx.globalAlpha = 1;
  }
  drawPixelHand(now);""",
    "  drawHearts();\n  drawPixelHand(now);")

# 7) 键盘输入：开场期间忽略
rep("document.addEventListener('keydown', function(e){\n  lastUserActivity=performance.now();",
    "document.addEventListener('keydown', function(e){\n  if (INTRO.active) return;\n  lastUserActivity=performance.now();")

# 8) 点击：开场期间点击即跳过
rep("cv.addEventListener('pointerdown', function(e){\n  pointerSeen = true;",
    "cv.addEventListener('pointerdown', function(e){\n  if (INTRO.active){ skipIntro(); return; }\n  pointerSeen = true;")

# 9) 标题与品牌信息
rep('<title>你一敲键盘，它就探出头。｜摸鱼喵 FishCat</title>',
    '<title>一只住在桌面上的小猫｜摸鱼喵 FishCat</title>')
src = src.replace('你一敲键盘，它就探出头。｜摸鱼喵 FishCat', '一只住在桌面上的小猫｜摸鱼喵 FishCat')
src = src.replace('摸鱼喵 FishCat：你一敲键盘，它就探出头。', '摸鱼喵 FishCat：一只住在桌面上的小猫')
rep('<h1><span class="hero-line">你一敲键盘，</span><span class="hero-line">它就探出头。</span></h1>',
    '<h1><span class="hero-line">一只住在桌面上的小猫，</span><span class="hero-line">摸鱼喵 FishCat</span></h1>')
rep('<span>摸鱼喵 FishCat · Windows 桌面宠物</span>', '<span>Windows 桌面宠物</span>')

io.open(path, 'w', encoding='utf-8', newline='').write(src)
print('OK')
