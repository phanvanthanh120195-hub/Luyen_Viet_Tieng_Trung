"""OCR lại cột tiếng Việt của các dòng trong bad_vi.json bằng vài cách xử lý ảnh khác; giữ kết quả hợp lệ chính tả nhất → vi_fix.json"""
import json, os
import numpy as np, pymupdf
from PIL import Image
from vietocr.tool.config import Cfg
from vietocr.tool.predictor import Predictor
from grid import PDF, page_image, find_grid, cells, clean
from vi_check import bad_syllables

def make(beam):
    cfg = Cfg.load_config_from_name('vgg_transformer'); cfg['device'] = 'cpu'; cfg['cnn']['pretrained'] = False
    cfg['predictor']['beamsearch'] = beam
    return Predictor(cfg)
greedy, beam = make(False), make(True)

items = json.load(open('bad_vi.json', encoding='utf-8'))
fix = json.load(open('vi_fix.json', encoding='utf-8')) if os.path.exists('vi_fix.json') else {}
doc = pymupdf.open(PDF)
cache, better = {}, 0
for it in items:
    if it['page'] not in cache:
        img = page_image(doc, it['page']); rows, cols = find_grid(img)
        cache[it['page']] = (cells(img, rows, cols, pad=3), [r for r in cells(img, rows, cols, pad=3, tidy=True)])
    raw_cells, tidy = cache[it['page']]
    # cùng chỉ số hàng như ocr_all (pad=8 bỏ hàng thấp hơn) — tìm theo thứ tự hàng đủ cao
    try:
        cell = tidy[it['idx']][3]
    except IndexError:
        continue
    variants = []
    for scale in (1.0, 1.6, 0.8):
        im = Image.fromarray(cell).convert('RGB')
        if scale != 1.0:
            im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
        for pred in (beam, greedy):
            txt, prob = pred.predict(im, return_prob=True)
            variants.append((len(bad_syllables(txt)), -(prob or 0), txt))
    variants.sort()
    best = variants[0]
    if best[0] < len(bad_syllables(it['vi'])):
        fix[f"{it['page']}:{it['idx']}"] = best[2]; better += 1
        print(f"{it['vi']!r:45} → {best[2]!r}")
json.dump(fix, open('vi_fix.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(f'sửa được {better}/{len(items)}')
