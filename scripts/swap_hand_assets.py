import io
p = r'website\index.html'
src = io.open(p, encoding='utf-8').read()

def rep(old, new):
    global src
    assert src.count(old) == 1, 'NOT FOUND or ambiguous: ' + old[:80]
    src = src.replace(old, new)

# 1) PIXEL_HAND: add typing images, new anchors for pet hand (fingertip contact point)
rep('''const PIXEL_HAND = {
  img:new Image(), mirror:new Image(), ready:false, failed:false,
  scale:0.0648, anchorX:900, anchorY:610, mirrorAnchorX:635,''',
'''const PIXEL_HAND = {
  img:new Image(), mirror:new Image(), typing:new Image(), typingMirror:new Image(), ready:false, failed:false,
  scale:0.0648, anchorX:620, anchorY:690, mirrorAnchorX:916,''')

# 2) load new assets with fresh cache-bust
rep('''PIXEL_HAND.img.src = 'assets/pixel-hand-open.png?v=20261209-approved1';
PIXEL_HAND.mirror.src = 'assets/pixel-hand-open-mirror.png?v=20261209-approved1';''',
'''PIXEL_HAND.img.src = 'assets/pixel-hand-pet.png?v=20261209-hand2';
PIXEL_HAND.mirror.src = 'assets/pixel-hand-pet-mirror.png?v=20261209-hand2';
PIXEL_HAND.typing.decoding = 'sync';
PIXEL_HAND.typingMirror.decoding = 'sync';
PIXEL_HAND.typing.src = 'assets/pixel-hand-typing.png?v=20261209-hand2';
PIXEL_HAND.typingMirror.src = 'assets/pixel-hand-typing-mirror.png?v=20261209-hand2';''')

# 3) drawIntroHand: custom anchor per image instead of hardcoded 900/610
rep('function drawIntroHand(img,x,y,rot,scale,alpha,fallbackDown){',
    '''function drawIntroHand(img,x,y,rot,scale,alpha,ax,ay){
  ax=(ax===undefined)?900:ax; ay=(ay===undefined)?610:ay;''')
rep('ctx.drawImage(img,-900*s,-610*s,img.width*s,img.height*s);',
    'ctx.drawImage(img,-ax*s,-ay*s,img.width*s,img.height*s);')
rep('if (fallbackDown) ctx.rect(fx-5,6,10,26); else ctx.rect(fx-5,-30,10,20);',
    'ctx.rect(fx-5,6,10,26);')

# 4) left typing hand: mirrored typing image, fingertip anchor
rep('drawIntroHand(PIXEL_HAND.img,g.cx-74*s,kbTop-8*s+bobL,Math.PI,0.052,1,true);',
    'drawIntroHand(PIXEL_HAND.typingMirror,g.cx-74*s,kbTop-6*s+bobL,0.06,0.052,1,1086,810);')

# 5) return-to-keyboard phase: crossfade pet hand -> typing hand
rep('''    drawIntroHand(PIXEL_HAND.img,
      rx+(g.cx+74*s-rx)*back, ry+(kbTop-10*s-ry)*back,
      0.35+(Math.PI-0.35)*back, 0.075, easeOut((t-5900)/300), false);''',
'''    var backK=easeOut((t-5900)/300);
    var backX=rx+(g.cx+74*s-rx)*back, backY=ry+(kbTop-10*s-ry)*back;
    if (backK<0.85) drawIntroHand(PIXEL_HAND.img,backX,backY,0.35,0.075,1-backK/0.85,620,690);
    if (backK>0.15) drawIntroHand(PIXEL_HAND.typing,backX,backY,0.35,0.075,(backK-0.15)/0.85,450,810);''')

# 6) right hand: typing before pet phase, pet hand during petting
rep('drawIntroHand(PIXEL_HAND.img,handX,handY,0.35,0.075,handAlpha,false);',
    'drawIntroHand(t<4400?PIXEL_HAND.typing:PIXEL_HAND.img,handX,handY,0.35,0.075,handAlpha,t<4400?450:620,t<4400?810:690);')

io.open(p, 'w', encoding='utf-8', newline='').write(src)
print('all replacements applied')
