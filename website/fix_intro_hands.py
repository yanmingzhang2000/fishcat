import io
p = r'website\index.html'
src = io.open(p, encoding='utf-8').read()

def rep(old, new):
    global src
    assert src.count(old) == 1, 'NOT FOUND or ambiguous: ' + old[:80]
    src = src.replace(old, new)

rep('  // 打字的左手（一直轻轻敲；摸头阶段也不消失）',
    '  // 打字的左手（猫猫来了就停止打字，手停在键盘上）')

rep('''    var bobL=Math.sin(t/130)*3.2*s;
    drawIntroHand(PIXEL_HAND.typingMirror,g.cx-74*s,kbTop-6*s+bobL,0.06,0.052,1,1086,810);''',
'''    var bobL=t<3600?Math.sin(t/130)*3.2*s:0;
    drawIntroHand(PIXEL.typingMirror_X,g.cx-74*s,kbTop_X+bobL,0.06,0.052,1,1086,810);''')

src = src.replace('PIXEL.typingMirror_X', 'PIXEL_HAND.typingMirror').replace('kbTop_X', 'kbTop+19*s')

rep('''  var petIn=easeInOut((t-4400)/700);
  var petT=Math.max(0,t-5100);''',
'''  var petIn=easeInOut((t-3600)/700);
  var petT=Math.max(0,t-4300);''')

rep('''  if (t<4400){
    if (t>=300){
      var bobR=Math.sin(t/130+Math.PI)*3.2*s;
      handX=g.cx+74*s; handY=kbTop-8*s+bobR;
    }
  } else if (t<5100){
    var p=petIn;
    handX=g.cx+74*s+(headX+6*s-(g.cx+74*s))*p;
    handY=(kbTop-8*s)+((headY-46*s)-(kbTop-8*s))*p - Math.sin(p*Math.PI)*36*s;
  } else if (t<5900){
''',
'''  if (t<3600){
    if (t>=300){
      var bobR=Math.sin(t/130+Math.PI)*3.2*s;
      handX=g.cx+74*s; handY=kbTop+17*s+bobR;
    }
  } else if (t<4300){
    var p=petIn;
    handX=g.cx+74*s+(headX+6*s-(g.cx+74*s))*p;
    handY=(kbTop+17*s)+((headY-46*s)-(kbTop+17*s))*p - Math.sin(p*Math.PI)*36*s;
  } else if (t<5900){
''')

rep('var backX=rx+(g.cx+74*s-rx)*back, backY=ry+(kbTop-10*s-ry)*back;',
    'var backX=rx+(g.cx+74*s-rx)*back, backY=ry+(kbTop+17*s-ry)*back;')

rep('''  } else if (handX!==undefined){
    drawIntroHand(t<4400?PIXEL_HAND.typing:PIXEL_HAND.img,handX,handY,0.35,0.075,handAlpha,t<4400?450:620,t<4400?810:690);
  }''',
'''  } else if (handX!==undefined){
    var popS=(t>=3600&&t<3950)?1+Math.sin(Math.min(1,(t-3600)/350)*Math.PI)*0.18:1;
    drawIntroHand(t<3600?PIXEL_HAND.typing:PIXEL_HAND.img,handX,handY,0.35,0.075*popS,handAlpha,t<3600?450:620,t<3600?810:690);
  }''')

rep('if (t>=5100 && t<5900 && now-INTRO.lastHeartAt>620){',
    'if (t>=4400 && now-INTRO.lastHeartAt>620 && t<5900){')

io.open(p, 'w', encoding='utf-8', newline='').write(src)
print('intro hand fixes applied')
