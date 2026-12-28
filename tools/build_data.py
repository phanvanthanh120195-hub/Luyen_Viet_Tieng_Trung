"""
Ghép kết quả OCR (tools/raw) với danh sách HSK 2.0 chính thức (tools/src, MIT — drkameleon/complete-hsk-vocabulary).
- Chữ Hán, pinyin có dấu, cấp HSK: lấy từ danh sách chính thức (OCR chỉ dùng để tìm đúng từ).
- Nghĩa tiếng Việt: lấy từ PDF (OCR), có làm sạch nhẹ.
Kết quả: ../src/data/words.json + tools/report.txt (các dòng cần xem lại).
"""
import glob, json, os, re, unicodedata
from difflib import SequenceMatcher
from collections import defaultdict
from pypinyin import pinyin as _py, Style as _Style
from vi_check import bad_syllables, fix_text, syllable_freq

def strip_tones(s: str) -> str:
    s = unicodedata.normalize('NFD', s.lower().replace('ü', 'v'))
    s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    return re.sub(r'[^a-z]', '', s)

# ---------- danh sách chính thức ----------
official = []
for lv in range(1, 7):
    for w in json.load(open(f'src/hsk{lv}.json', encoding='utf-8')):
        # Ưu tiên cách đọc thường (forms[0] đôi khi là họ người: 白 "Bái")
        cands = [x for x in w['forms'] if x['transcriptions']['pinyin'][:1].islower()
                 and not x['meanings'][0].lower().startswith('surname')] or w['forms']
        # Nhiều cách đọc (要 yāo/yào, 吗 má/ma): chọn cách đọc mặc định theo pypinyin
        common = ''.join(p[0] for p in _py(w['simplified'], style=_Style.TONE))
        f = next((x for x in cands if x['transcriptions']['pinyin'].replace(' ', '') == common), cands[0])
        official.append({
            'han': w['simplified'], 'level': lv,
            'pinyin': f['transcriptions']['pinyin'].replace(' ', '').replace('u:', 'ü'),
            'key': strip_tones(f['transcriptions']['pinyin']),
            'en': '; '.join(f['meanings'][:2]),
        })
by_key, by_han = defaultdict(list), defaultdict(list)
for i, o in enumerate(official):
    by_key[o['key']].append(i)
    by_han[o['han']].append(i)
    by_key[o['key'][:3]].append(i)        # dò gần đúng theo 3 chữ cái đầu

OFFICIAL_CHARS = {c for o in official for c in o['han']} | set('…')

# ---------- dòng OCR ----------
rows = []
for path in sorted(glob.glob('raw/page-*.json')):
    page = json.load(open(path, encoding='utf-8'))
    for idx, r in enumerate(page['rows']):
        vi = r['vi'].strip()
        if not r['py'].strip() and not r['han'].strip():
            continue                                     # dòng tiêu đề trang
        if 'Phien' in r['py'] or 'Nghĩa' in vi:
            continue                                     # hàng tiêu đề bảng
        han = ''.join(c for c in r['han'] if c in OFFICIAL_CHARS)   # bỏ chữ rác do hình mờ in chìm (藍, 銀, 。…)
        lv = re.search(r'([1-6])\s*$', r['lv'])
        rows.append({'page': page['page'], 'idx': idx, 'han': han, 'key': strip_tones(r['py']), 'vi': vi,
                     'lv': int(lv.group(1)) if lv else None})

# ---------- sửa tay (tools/manual.json, đối chiếu bằng mắt với ảnh scan) ----------
MANUAL = json.load(open('manual.json', encoding='utf-8')) if os.path.exists('manual.json') else {}
VERIFIED = set(json.load(open('verified.json', encoding='utf-8'))) if os.path.exists('verified.json') else set()
VI_FIX = json.load(open('vi_fix.json', encoding='utf-8')) if os.path.exists('vi_fix.json') else {}   # OCR lại (reocr.py)
for row in rows:
    if f"{row['page']}:{row['idx']}" in VI_FIX:
        row['vi'] = VI_FIX[f"{row['page']}:{row['idx']}"]
    m = MANUAL.get(f"{row['page']}:{row['idx']}")
    if m:
        row.update(han=m['han'], key=strip_tones(m['pinyin']), vi=m['vi'], lv=m['level'], manual=m)

def score(row, o) -> float:
    s = 3 * SequenceMatcher(None, row['han'], o['han']).ratio() if row['han'] else 0
    s += 2 * SequenceMatcher(None, row['key'], o['key']).ratio()
    if row['lv'] == o['level']:
        s += 1
    return s

def is_han(s: str) -> bool:
    return bool(s) and all('\u4e00' <= c <= '\u9fff' for c in s)

from pypinyin import lazy_pinyin, pinyin as py_tone, Style

match, used = {}, set()          # ri → (oi, cách ghép)
dup_of = {}                      # ri (dòng lặp) → ri gốc
def take(ri, oi, how):
    match[ri] = (oi, how); used.add(oi)

# 1) Chữ Hán trùng khớp: ưu tiên cùng cấp, rồi gần pinyin nhất
pairs = []
for ri, row in enumerate(rows):
    for oi in by_han.get(row['han'], []):
        pairs.append((score(row, official[oi]) + 1, ri, oi))
    # rác hay dính ở cuối ô ("饱人", "博士人"): bỏ chữ cuối mà pinyin vẫn khớp → cũng là trùng chữ Hán
    if len(row['han']) > 1:
        for oi in by_han.get(row['han'][:-1], []):
            if official[oi]['key'] == row['key']:
                pairs.append((score(row, official[oi]), ri, oi))
for s, ri, oi in sorted(pairs, reverse=True):
    if ri not in match and oi not in used:
        take(ri, oi, 'han')

# 2) Dòng lặp trong PDF (cùng 1 từ, ghi ở 2 cấp) → gộp nghĩa vào dòng đã ghép
first_row_of = {}
for ri, (oi, _) in match.items():
    first_row_of.setdefault(oi, ri)
for ri, row in enumerate(rows):
    if ri in match:
        continue
    # chỉ là dòng lặp khi pinyin cũng khớp — OCR đọc chữ rác ("掰" thành "人") thì không được gộp nghĩa vào 人
    cands = [oi for oi in by_han.get(row['han'], []) if row.get('manual') or (SequenceMatcher(None, official[oi]['key'], row['key']).ratio() >= 0.8 and abs(len(official[oi]['key']) - len(row['key'])) <= 1)]
    cands += [oi for oi in by_han.get(row['han'][:-1], []) if official[oi]['key'] == row['key']] if len(row['han']) > 1 else []
    if row.get('manual') and all(official[oi]['pinyin'] != row['manual']['pinyin'] for oi in cands):
        continue
    for oi in cands:
        if oi in used:
            dup_of[ri] = first_row_of[oi]
            break

# 3) Chữ Hán đọc nhầm: pinyin + cấp + số chữ chỉ ra ĐÚNG 1 từ chưa ghép
for ri, row in enumerate(rows):
    if ri in match or ri in dup_of or not row['key']:
        continue
    cand = [oi for oi in by_key.get(row['key'], []) if oi not in used and official[oi]['key'] == row['key']
            and official[oi]['level'] == row['lv'] and (not row['han'] or len(official[oi]['han']) == len(row['han']))]
    if len(cand) == 1:
        take(ri, cand[0], 'key')

# 3b) Đọc nhầm sang chữ cùng âm (包茯 → 包袱): đúng 1 từ chưa ghép có cùng pinyin + cùng số chữ (bỏ qua cấp)
for ri, row in enumerate(rows):
    if ri in match or ri in dup_of or not row['key'] or not row['han']:
        continue
    cand = [oi for oi in by_key.get(row['key'], []) if oi not in used and official[oi]['key'] == row['key']
            and len(official[oi]['han']) == len(row['han'])]
    if len(cand) == 1:
        take(ri, cand[0], 'key')

# 4) Còn lại: gần đúng, điểm cao
pairs = []
for ri, row in enumerate(rows):
    if ri in match or ri in dup_of:
        continue
    for oi in set(by_key.get(row['key'], [])) | set(by_key.get(row['key'][:3], [])):
        if oi not in used:
            pairs.append((score(row, official[oi]), ri, oi))
for s, ri, oi in sorted(pairs, reverse=True):
    if s >= 4.6 and ri not in match and oi not in used:
        take(ri, oi, 'fuzzy')

# 5) Từ chỉ có trong PDF: giữ khi pinyin tự tính từ chữ OCR == cột pinyin OCR (kiểm tra chéo)
pdf_only = {}
for ri, row in enumerate(rows):
    if ri in match or ri in dup_of or not is_han(row['han']) or not row['lv']:
        continue
    if ''.join(lazy_pinyin(row['han'])).replace('ü', 'v') == row['key']:
        pdf_only[ri] = ''.join(x[0] for x in py_tone(row['han'], style=Style.TONE))

# ---------- làm sạch nghĩa tiếng Việt ----------
def clean_vi(v: str) -> str:
    v = re.sub(r'\s+', ' ', v).strip(' ,;')
    v = re.sub(r'\s*,\s*', ', ', v)
    if v[:1].isupper() and v[1:2].islower() and not v.isupper():
        v = v[0].lower() + v[1:]                         # "Sắc, hầm" → "sắc, hầm"
    if v.isupper() and len(v) > 2:
        v = v.lower()                                    # "ÔI, ÔI CHAO" → "ôi, ôi chao"
    return v

def merge_vi(a: str, b: str) -> str:
    parts = [x.strip() for x in a.split(',')]
    for x in b.split(','):
        x = x.strip()
        if x and x not in parts:
            parts.append(x)
    return ', '.join(p for p in parts if p)

def suspicious(v: str) -> bool:
    return bool(re.search(r'[0-9]|[^\w\s,.;:()/\-–…!?\'"]', v)) or len(v) < 1

# + một ít âm tiết thông dụng làm mốc (dữ liệu OCR hay đọc sai đúng những âm tiết này nên tự nó không đủ)
SEED = """diễn diện điện đến định đoán dễ dẫn dụng dương dịp duyên do du dự đạo đọc đọa đột đèn đẽo đường đúng
dùng dài dạy dậy dân dần dầu đầu đi đã đây đều đó điều đổi đối đồng động độ đơn đứng được đỡ dỗ dò dọn dọa dữ
quy quay quanh quân quản quan quét quăng quẹo quỳ quây quần quyết quyền quyến quá quả quen quên qua thiếu thung thay thuốc thú""".split()
FREQ = syllable_freq([*(r['vi'] for r in rows), *(m['vi'] for m in MANUAL.values()), ' '.join(SEED * 3)])
def auto_fix(vi: str) -> str:
    return fix_text(vi, FREQ) if bad_syllables(vi) else vi

# nghĩa gộp từ các dòng lặp
extra = defaultdict(list)
for ri, base in dup_of.items():
    extra[base].append(auto_fix(clean_vi(rows[ri]['vi'])))

words, review, unmatched, flagged, bad_vi, rowmap = [], [], [], [], [], []
for ri, row in enumerate(rows):
    if ri in dup_of:
        continue
    vi = clean_vi(row['vi']) if row.get('manual') else auto_fix(clean_vi(row['vi']))
    for e in extra.get(ri, []):
        vi = merge_vi(vi, e)
    flags = []
    m = row.get('manual')
    if ri in match:
        oi, how = match[ri]
        o = official[oi]
        w = {'han': o['han'], 'pinyin': m['pinyin'] if m else o['pinyin'], 'level': o['level'], 'en': o['en']}
        if how != 'han' and not m:
            flags.append('match')
    elif m:
        w = {'han': m['han'], 'pinyin': m['pinyin'], 'level': m['level'], 'en': ''}
    elif ri in pdf_only:
        w = {'han': row['han'], 'pinyin': pdf_only[ri], 'level': row['lv'], 'en': ''}
        flags.append('pdf')
    else:
        review.append(f'KHÔNG KHỚP  trang {row["page"]}: {row["han"]} | {row["key"]} | {row["vi"]}')
        unmatched.append({'page': row['page'], 'idx': row['idx'], 'han': row['han'], 'key': row['key'], 'vi': row['vi']})
        continue
    if (suspicious(vi) or bad_syllables(vi)) and not m:
        flags.append('vi')
        bad_vi.append({'page': row['page'], 'idx': row['idx'], 'vi': vi})
    if m or f"{row['page']}:{row['idx']}" in VERIFIED:
        flags = []                                        # đã đối chiếu bằng mắt với ảnh scan
    w = {'id': len(words) + 1, **w, 'vi': vi, 'page': row['page']}
    rowmap.append([row['page'], row['idx']])
    if flags:
        w['check'] = flags
        flagged.append({'page': row['page'], 'idx': row['idx'], 'han': w['han'], 'pinyin': w['pinyin'], 'vi': vi, 'level': w['level'], 'flags': flags})
        review.append(f'XEM LẠI {",".join(flags):9} trang {row["page"]}: OCR {row["han"]}/{row["key"]} → {w["han"]} {w["pinyin"]} | {vi}')
    words.append(w)

# Cùng chữ Hán xuất hiện 2 lần (danh sách chính thức có 1 chữ ở 2 cách đọc) → gộp làm 1 mục
seen, merged = {}, []
for w, rmap in zip(words, rowmap):
    if w['han'] in seen:
        k = seen[w['han']]
        first = merged[k][0]
        for py in w['pinyin'].split(' / '):
            if py not in first['pinyin'].split(' / '):
                first['pinyin'] += ' / ' + py
        first['vi'] = merge_vi(first['vi'], w['vi'])
        first['level'] = min(first['level'], w['level'])
        continue
    seen[w['han']] = len(merged)
    merged.append((w, rmap))
words = [{**w, 'id': i + 1} for i, (w, _) in enumerate(merged)]
# Sửa nghĩa theo chữ Hán (phát hiện khi soạn câu ví dụ) — tools/vi_fix_han.json
VI_FIX_HAN = json.load(open('vi_fix_han.json', encoding='utf-8')) if os.path.exists('vi_fix_han.json') else {}
if os.path.exists('vi_fix_han.tsv'):      # thêm: mỗi dòng "chữ Hán<TAB>nghĩa đúng"
    for line in open('vi_fix_han.tsv', encoding='utf-8'):
        if '\t' in line and not line.startswith('#'):
            h, v = line.rstrip('\n').split('\t', 1)
            VI_FIX_HAN[h.strip()] = v.strip()
PY_FIX_HAN = json.load(open('pinyin_fix_han.json', encoding='utf-8')) if os.path.exists('pinyin_fix_han.json') else {}
for w in words:
    if w['han'] in VI_FIX_HAN:
        w['vi'] = VI_FIX_HAN[w['han']]
    if w['han'] in PY_FIX_HAN:          # chữ nhiều cách đọc: lấy cách đọc đúng với nghĩa trong sách
        w['pinyin'] = PY_FIX_HAN[w['han']]
rowmap = [r for _, r in merged]

missing = [official[i] for i in range(len(official)) if i not in used]
for o in missing:
    review.append(f'THIẾU NGHĨA  HSK{o["level"]} {o["han"]} {o["pinyin"]} ({o["en"]})')

import os
os.makedirs('../src/data', exist_ok=True)
json.dump(words, open('../src/data/words.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
open('report.txt', 'w', encoding='utf-8').write('\n'.join(review))
json.dump(unmatched, open('unmatched.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump(flagged, open('flagged.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump(bad_vi, open('bad_vi.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump(rowmap, open('rowmap.json', 'w'))
per = defaultdict(int)
for w in words:
    per[w['level']] += 1
print(f'Dòng OCR: {len(rows)} · thành từ: {len(words)} (chỉ có trong PDF: {len(pdf_only)}) · dòng lặp đã gộp: {len(dup_of)} · không khớp: {sum(1 for x in review if x.startswith("KHÔNG"))} · từ chính thức chưa có nghĩa: {len(missing)}')
print('Theo cấp:', dict(sorted(per.items())), '· cần xem lại:', sum(1 for w in words if 'check' in w))
