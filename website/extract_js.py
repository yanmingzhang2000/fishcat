import io, re
src = io.open(r'C:\Users\maggie.zhang\Desktop\code\fishcat\website\index.html', encoding='utf-8').read()
scripts = re.findall(r'<script>(.*?)</script>', src, re.S)
print('inline scripts:', len(scripts))
big = max(scripts, key=len)
io.open(r'C:\Users\maggie.zhang\.codex\visualizations\2026\12\09\01a2597f-11e0-7cf2-b057-2cf3429d9c4c\check.js','w',encoding='utf-8').write(big)
