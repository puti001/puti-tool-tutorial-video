from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H = 1920, 1080
B = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
R = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
TEAL = (11, 61, 122); TEAL2 = (21, 101, 192); AMBER = (245, 176, 65); WHITE = (255, 255, 255); MINT = (187, 222, 251)

def bg():
    img = Image.new('RGB', (W, H), TEAL)
    d = ImageDraw.Draw(img, 'RGBA')
    for i in range(H):
        t = i / H
        d.line([(0, i), (W, i)], fill=tuple(int(TEAL[c] + (TEAL2[c] - TEAL[c]) * t) for c in range(3)))
    for (x, y, r, a) in [(1650, 120, 300, 26), (120, 980, 260, 20), (900, 60, 140, 16)]:
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, a))
    return img

def xiaoji(img, cx, cy, size):
    ch = Image.open('/home/hatch/workspace/characters/xiaoji-gigi-character.png').convert('RGB')
    ch = ch.resize((size, size), Image.LANCZOS)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size, size], radius=64, fill=255)
    shadow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([0, 0, size, size], radius=64, fill=(0, 0, 0, 110))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    img.paste(shadow, (cx - size // 2 + 10, cy - size // 2 + 16), shadow)
    img.paste(ch, (cx - size // 2, cy - size // 2), mask)

def pill(d, x, y, text, font, fg, bgc):
    w = d.textlength(text, font=font)
    d.rounded_rectangle([x, y, x + w + 56, y + 64], radius=32, fill=bgc)
    d.text((x + 28, y + 10), text, font=font, fill=fg)

# title card
img = bg(); d = ImageDraw.Draw(img)
pill(d, 150, 150, 'Puti-AI 工具教學', ImageFont.truetype(B, 40), TEAL, AMBER)
d.text((146, 270), '課堂白板', font=ImageFont.truetype(B, 190), fill=WHITE)
d.text((152, 510), '90 秒學會', font=ImageFont.truetype(B, 84), fill=AMBER)
d.text((154, 640), '開課文・畫重點・雷射筆講解・匯出 PDF', font=ImageFont.truetype(R, 46), fill=MINT)
d.text((154, 855), '不用安裝、不用註冊，點連結就能上課用', font=ImageFont.truetype(R, 40), fill=(219, 234, 254))
xiaoji(img, 1520, 540, 620)
img.save('whiteboard-pilot/title.png')

# end card
img = bg(); d = ImageDraw.Draw(img)
pill(d, 150, 140, '重點回顧', ImageFont.truetype(B, 40), TEAL, AMBER)
d.text((146, 250), '就是這麼簡單！', font=ImageFont.truetype(B, 130), fill=WHITE)
steps = ['1　開啟 PDF／圖片', '2　筆、螢光筆、雷射筆畫重點', '3　投影上課，匯出 PDF 存好']
y = 470
for s in steps:
    d.text((156, y), s, font=ImageFont.truetype(R, 54), fill=(232, 242, 253)); y += 96
d.text((154, 830), '更多 Puti-AI 工具教學，我們下支影片見', font=ImageFont.truetype(B, 48), fill=AMBER)
xiaoji(img, 1560, 560, 560)
img.save('whiteboard-pilot/end.png')
print('cards done')
