"""
OCR cả quyển "5000 từ vựng HSK-6" → tools/raw/page-XXX.json (mỗi trang 1 file, chạy lại thì bỏ qua trang đã có).
Chữ Hán / pinyin / cấp HSK: RapidOCR (chỉ nhận dạng, từng ô). Nghĩa tiếng Việt: VietOCR.

  .venv/Scripts/python ocr_all.py [trang_đầu] [trang_cuối]
"""
import json, os, sys, time
import numpy as np
import pymupdf
from PIL import Image
from rapidocr_onnxruntime import RapidOCR
from vietocr.tool.config import Cfg
from vietocr.tool.predictor import Predictor
from grid import PDF, page_image, find_grid, cells

os.makedirs('raw', exist_ok=True)
cfg = Cfg.load_config_from_name('vgg_transformer')
cfg['device'] = 'cpu'
cfg['cnn']['pretrained'] = False
viet = Predictor(cfg)
rapid = RapidOCR()
to3 = lambda a: np.stack([a] * 3, -1)

doc = pymupdf.open(PDF)
first = int(sys.argv[1]) if len(sys.argv) > 1 else 2
last = int(sys.argv[2]) if len(sys.argv) > 2 else doc.page_count

for n in range(first, last + 1):
    path = f'raw/page-{n:03d}.json'
    if os.path.exists(path):
        continue
    t = time.time()
    img = page_image(doc, n)
    rows, cols = find_grid(img)
    if len(cols) != 6:
        print(f'trang {n}: không thấy đủ 5 cột ({len(cols) - 1}) — bỏ qua')
        json.dump({'page': n, 'error': 'grid', 'rows': []}, open(path, 'w', encoding='utf-8'))
        continue
    cs = cells(img, rows, cols, pad=8)              # chữ Hán / pinyin / HSK: ô nguyên
    tidy = cells(img, rows, cols, pad=3, tidy=True) # tiếng Việt: cắt sát + làm sạch
    rec = rapid.text_recognizer([to3(c[i]) for c in cs for i in (1, 2, 4)])[0]
    vi = viet.predict_batch([Image.fromarray(c[3]).convert('RGB') for c in tidy])
    out = []
    for k in range(len(cs)):
        (han, sh), (py, sp), (lv, sl) = rec[3 * k], rec[3 * k + 1], rec[3 * k + 2]
        out.append({'han': han, 'py': py, 'vi': vi[k], 'lv': lv, 'score': round(float(min(sh, sp)), 3)})
    json.dump({'page': n, 'rows': out}, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(f'trang {n}: {len(out)} hàng, {time.time() - t:.1f}s', flush=True)
