# -*- coding: utf-8 -*-
"""合成小红书第 1 篇的 9 张 1080x1440 配图。"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys
sys.stdout.reconfigure(encoding="utf-8")

W, H = 1080, 1440
CREAM = (250, 246, 238)
INK = (26, 40, 74)
NAVY = (24, 36, 68)
ORANGE = (242, 148, 44)
ORANGE_DARK = (226, 122, 20)
SOFT = (108, 118, 140)
BORDER = (226, 214, 192)

FB = r"C:\Windows\Fonts\msyhbd.ttc"
FR = r"C:\Windows\Fonts\msyh.ttc"
def font(sz, bold=True):
    return ImageFont.truetype(FB if bold else FR, sz)

def new_card(page):
    img = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(img)
    d.text((72, 60), "摸鱼喵 FishCat", font=font(30), fill=SOFT)
    d.text((W-72, 64), f"{page:02d} / 09", font=font(26, False), fill=SOFT, anchor="ra")
    return img, d

def text_block(d, lines, y=170, gap=None, hl=None):
    """lines 每项: (text, size) / (text, size, bold) / (text, size, bold, color)"""
    hl = hl or {}
    cur = y
    for item in lines:
        text, sz = item[0], item[1]
        bold = item[2] if len(item) > 2 else True
        col = item[3] if len(item) > 3 else INK
        f = font(sz, bold)
        segs = [(text, col)]
        for k, v in hl.items():
            if k in text:
                segs = []
                rest = text
                while k in rest:
                    i = rest.index(k)
                    if i: segs.append((rest[:i], col))
                    segs.append((k, v))
                    rest = rest[i+len(k):]
                if rest: segs.append((rest, col))
                break
        total = sum(d.textlength(s, font=f) for s, _ in segs)
        x = W//2 - total/2
        for s, c in segs:
            d.text((x, cur), s, font=f, fill=c)
            x += d.textlength(s, font=f)
        cur += sz + (gap if gap is not None else int(sz*0.42))
    return cur

def footer(d, page):
    d.text((W//2, H-80), f"{page} / 9", font=font(26, False), fill=SOFT, anchor="ma")

def panel(img, d, box, src, src_box, radius=36, border=True):
    """截图裁剪区域贴进深蓝圆角面板（cover 模式，NEAREST 保持像素感）。"""
    x0, y0, x1, y1 = box
    pw, ph = x1-x0, y1-y0
    sw, sh = src_box[2]-src_box[0], src_box[3]-src_box[1]
    scale = max(pw/sw, ph/sh)
    cw, ch = int(pw/scale), int(ph/scale)
    cx, cy = (src_box[0]+src_box[2])//2, (src_box[1]+src_box[3])//2
    sx0, sy0 = cx-cw//2, cy-ch//2
    crop = src.crop((sx0, sy0, sx0+cw, sy0+ch)).resize((pw, ph), Image.NEAREST)
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw, ph), radius=radius, fill=255)
    img.paste(crop, (x0, y0), mask)
    if border:
        d.rounded_rectangle((x0-4, y0-4, x1+4, y1+4), radius=radius+4, outline=BORDER, width=6)

def navy_gradient(w, h):
    g = Image.new("RGB", (w, h))
    gd = ImageDraw.Draw(g)
    for y in range(h):
        t = y / h
        gd.line([(0, y), (w, y)], fill=(int(24+14*t), int(36+18*t), int(68+30*t)))
    return g

def big_cat(src, scale=3, feather=30, box=None):
    """从皮肤截图中央抠出猫+影子，羽化边缘，用于深蓝底。box 可自定义裁剪框。"""
    w, h = src.size
    if box is None:
        y1 = min(h, h//2 + 200)
        box = (w//2-230, h//2-120, w//2+230, y1)
    crop = src.crop(box)
    big = crop.resize((int(crop.width*scale), int(crop.height*scale)), Image.NEAREST)
    mask = Image.new("L", big.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, big.size[0], big.size[1]), radius=120, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(feather))
    return big, mask

def card1():
    img, d = new_card(1)
    d.text((W//2, 150), '上班时', font=font(96), fill=INK, anchor='ma')
    f = font(96)
    pre, hl = '我养了一只', '猫'
    total = d.textlength(pre, font=f) + d.textlength(hl, font=f)
    x = W//2 - total/2
    d.text((x, 290), pre, font=f, fill=INK)
    x += d.textlength(pre, font=f)
    d.text((x, 290), hl, font=f, fill=ORANGE_DARK)
    d.text((W//2, 470), '它住在屏幕里，我打字它就探头。', font=font(42, False), fill=SOFT, anchor='ma')

    pw, ph = 760, 660
    px0, py0 = (W-pw)//2, 600
    src = Image.open('qa/screenshots/skin-orange.png').convert('RGB')
    # 面板背景直接用猫所在区域拉伸铺满+轻模糊，颜色与贴图天然一致
    box = (218, 142, 388, 292)
    region = src.crop(box)
    # 按行左右插值抹掉猫和影子，只留背景纹理
    region = region.copy()
    rpx = region.load()
    rw, rh = region.size
    for y in range(rh):
        c0, c1 = rpx[10, y], rpx[rw-11, y]
        for x in range(10, rw-10):
            t = (x - 10) / (rw - 21)
            rpx[x, y] = tuple(int(c0[i] + (c1[i]-c0[i]) * t) for i in range(3))
    bh = int(pw * region.height / region.width)
    bg = region.resize((pw, bh), Image.LANCZOS).filter(ImageFilter.GaussianBlur(10))
    if bh >= ph:
        bg = bg.crop((0, (bh-ph)//2, pw, (bh-ph)//2 + ph))
    else:
        pad = Image.new('RGB', (pw, ph), bg.getpixel((pw//2, bh-1)))
        pad.paste(bg, (0, 0))
        bg = pad
    big, mask = big_cat(src, scale=3.4, feather=45, box=box)
    bg.paste(big, (pw//2 - big.width//2, ph - 40 - big.height), mask)
    m2 = Image.new('L', (pw, ph), 0)
    ImageDraw.Draw(m2).rounded_rectangle((0, 0, pw, ph), radius=40, fill=255)
    img.paste(bg, (px0, py0), m2)
    d.rounded_rectangle((px0-5, py0-5, px0+pw+5, py0+ph+5), 45, outline=BORDER, width=6)

    d.text((W//2, H-120), '摸鱼喵 FishCat · 桌面像素小猫', font=font(36), fill=ORANGE_DARK, anchor='ma')
    return img

def card2():
    img, d = new_card(2)
    text_block(d, [("工位没有猫，", 84), ("那就自己养一只。", 84)], y=180, hl={"猫": ORANGE_DARK})
    src = Image.open("qa/screenshots/intro-1-peek.png").convert("RGB")
    panel(img, d, (110, 500, W-110, 1280), src, (430, 560, 1010, 880))
    footer(d, 2)
    return img

def card3():
    img, d = new_card(3)
    text_block(d, [("我敲键盘，", 64), ("它从屏幕边探头。", 64), ("我停下来，", 64), ("它慢慢趴下。", 64)], y=130, gap=22, hl={"探头": ORANGE_DARK, "趴下": ORANGE_DARK})
    src = Image.open("qa/screenshots/intro-3-keyboard.png").convert("RGB")
    panel(img, d, (110, 660, W-110, 1330), src, (430, 560, 1010, 880))
    footer(d, 3)
    return img

def card4():
    img, d = new_card(4)
    text_block(d, [("右键点它，会冒出爱心。", 62), ("不是任务，也不是打卡，", 46, False), ("只是一个小回应。", 46, False)], y=170)
    src = Image.open("qa/screenshots/intro-5-sit.png").convert("RGB")
    panel(img, d, (110, 560, W-110, 1330), src, (430, 560, 1010, 880))
    footer(d, 4)
    return img

def card5():
    img, d = new_card(5)
    text_block(d, [("饿了可以投喂，", 60), ("无聊可以跳舞，", 60), ("忙起来可以睡觉。", 60), ("它有自己的小脾气。", 44, False)], y=130, gap=20, hl={"投喂": ORANGE_DARK, "跳舞": ORANGE_DARK, "睡觉": ORANGE_DARK})
    src = Image.open("qa/screenshots/landing-p0-desktop-trial.png").convert("RGB")
    panel(img, d, (110, 640, W-110, 1330), src, (560, 380, 880, 820))
    footer(d, 5)
    return img

def card6():
    img, d = new_card(6)
    text_block(d, [("6 套皮肤", 76), ("今天想养哪一只？", 46, False)], y=140, gap=24, hl={"皮肤": ORANGE_DARK})
    names = [("skin-orange.png", "橘猫"), ("skin-grey.png", "灰猫"), ("skin-calico.png", "三花"),
             ("skin-black.png", "黑猫"), ("skin-cow.png", "奶牛猫"), ("skin-cyber.png", "赛博咪咪")]
    tw, th, gap = 290, 300, 24
    x0 = (W - tw*3 - gap*2)//2
    y0 = 460
    for i, (fn, label) in enumerate(names):
        r, c = divmod(i, 3)
        bx0 = x0 + c*(tw+gap)
        by0 = y0 + r*(th+gap+64)
        src = Image.open("qa/screenshots/"+fn).convert("RGB")
        crop = src.resize((tw, th), Image.NEAREST)
        mask = Image.new("L", (tw, th), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, tw, th), radius=28, fill=255)
        img.paste(crop, (bx0, by0), mask)
        d.text((bx0+tw//2, by0+th+18), label, font=font(34), fill=INK, anchor="ma")
    footer(d, 6)
    return img

def card7():
    img, d = new_card(7)
    text_block(d, [("3 档尺寸", 76), ("小尺寸放角落，大尺寸放中间。", 46, False)], y=140, gap=24, hl={"尺寸": ORANGE_DARK})
    names = [("size-s.png", "小"), ("size-m.png", "标准"), ("size-l.png", "大")]
    tw, th, gap = 320, 360, 28
    x0 = (W - tw*3 - gap*2)//2
    y0 = 480
    for i, (fn, label) in enumerate(names):
        bx0 = x0 + i*(tw+gap)
        src = Image.open("qa/screenshots/"+fn).convert("RGB")
        crop = src.resize((tw, th), Image.NEAREST)
        mask = Image.new("L", (tw, th), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, tw, th), radius=28, fill=255)
        img.paste(crop, (bx0, y0), mask)
        d.text((bx0+tw//2, y0+th+18), label, font=font(36), fill=INK, anchor="ma")
    footer(d, 7)
    return img

def card8():
    img, d = new_card(8)
    text_block(d, [("浏览器可以先玩，", 64), ("不用先装软件。", 64), ("想常驻桌面，再看 Windows 版。", 44, False)], y=150, gap=22, hl={"先玩": ORANGE_DARK})
    src = Image.open("qa/screenshots/landing-p0-desktop-trial.png").convert("RGB")
    panel(img, d, (110, 580, W-110, 1330), src, (300, 0, 1140, 900))
    footer(d, 8)
    return img

def card9():
    img, d = new_card(9)
    text_block(d, [("它叫摸鱼喵 FishCat。", 74), ("一个安静的工位搭子。", 50, False)], y=200, gap=26, hl={"摸鱼喵": ORANGE_DARK})
    bg = navy_gradient(860, 720)
    src = Image.open("qa/screenshots/skin-orange.png").convert("RGB")
    big, mask = big_cat(src, scale=3, feather=24)
    bg.paste(big, (430-big.width//2, 660-big.height), mask)
    panel(img, d, (110, 560, W-110, 1280), bg, (0, 0, 860, 720), border=False)
    bw = d.textlength("入口看置顶 / 主页说明", font=font(40))
    d.rounded_rectangle((W//2-bw/2-48, H-260, W//2+bw/2+48, H-176), 42, fill=ORANGE)
    d.text((W//2, H-218), "入口看置顶 / 主页说明", font=font(40), fill=(255, 252, 245), anchor="mm")
    footer(d, 9)
    return img

cards = [card1, card2, card3, card4, card5, card6, card7, card8, card9]
for i, fn in enumerate(cards, 1):
    out = fn()
    out.save(f"marketing/post1/{i:02d}.png")
    print(f"saved marketing/post1/{i:02d}.png")


