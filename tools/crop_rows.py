"""Ghép ảnh các dòng trong unmatched.json thành vài ảnh dọc có đánh số — để người xem đối chiếu."""
import json, sys
import numpy as np, pymupdf
from PIL import Image, ImageDraw, ImageFont
FONT = ImageFont.truetype('arial.ttf', 17)
from grid import PDF, page_image, find_grid

items = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'unmatched.json', encoding='utf-8'))
doc = pymupdf.open(PDF)
strips, cache = [], {}
for k, it in enumerate(items):
    if it['page'] not in cache:
        img = page_image(doc, it['page']); cache[it['page']] = (img, *find_grid(img))
    img, rows, cols = cache[it['page']]
    good = [r for r in range(len(rows) - 1) if rows[r + 1] - rows[r] - 16 >= 20]
    r = good[it['idx']]
    s = Image.fromarray(img[rows[r]:rows[r + 1], cols[0]:cols[-1]]).convert('RGB')
    s = s.resize((s.width // 2, s.height // 2))
    lab = Image.new('RGB', (70, s.height), 'white'); ImageDraw.Draw(lab).text((8, 8), str(k), fill='red')
    row = Image.new('RGB', (s.width + 70, s.height), 'white'); row.paste(lab, (0, 0)); row.paste(s, (70, 0))
    if 'pinyin' in it:   # hiện cách đang ghép, để so với ảnh
        info = Image.new('RGB', (row.width, 22), (255, 245, 200))
        ImageDraw.Draw(info).text((76, 1), f"→ {it['han']}  {it['pinyin']}  L{it['level']}  |  {it['vi']}", fill='black', font=FONT)
        both = Image.new('RGB', (row.width, row.height + 22), 'white'); both.paste(row, (0, 0)); both.paste(info, (0, row.height)); row = both
    strips.append(row)
for b in range(0, len(strips), 14):
    part = strips[b:b + 14]
    out = Image.new('RGB', (part[0].width, sum(p.height for p in part)), 'white')
    y = 0
    for p in part: out.paste(p, (0, y)); y += p.height
    out.save(f'_rows{b // 14:02d}.png')
print(len(strips))
