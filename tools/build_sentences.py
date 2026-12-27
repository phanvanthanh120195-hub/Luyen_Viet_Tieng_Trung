"""
Câu ví dụ: tools/sentences/hsk*.tsv (chữ Hán ⇥ câu 1 ⇥ dịch 1 ⇥ câu 2 ⇥ dịch 2) → ../src/data/sentences.json
Pinyin tự tạo (jieba tách từ + pypinyin). Kiểm tra: từ có trong bộ 5000 từ, câu chứa đúng từ đó.
"""
import glob, json, re
import jieba
from pypinyin import pinyin, Style

jieba.setLogLevel(60)
words = {w['han']: w for w in json.load(open('../src/data/words.json', encoding='utf-8'))}
for w in words.values():                      # đưa từ vựng HSK vào từ điển tách từ
    jieba.add_word(re.sub(r'[…]', '', w['han']), freq=20000)

PUNCT = '，。！？、；：“”‘’（）《》…—·,.!?;:"()'

import unicodedata
def plain(s: str) -> str:
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').replace('ü', 'v')

def tokens(zh: str) -> list[str]:
    """Tách câu: ưu tiên từ dài nhất có trong bộ 5000 từ; đoạn không có thì để jieba tách."""
    out, i, buf = [], 0, ''
    while i < len(zh):
        j = next((j for j in range(min(len(zh), i + 6), i + 1, -1) if zh[i:j] in words), None)
        if j:
            if buf: out += list(jieba.cut(buf, HMM=False)); buf = ''
            out.append(zh[i:j]); i = j
        else:
            buf += zh[i]; i += 1
    if buf: out += list(jieba.cut(buf, HMM=False))
    return out


def join_syl(syl: list[str]) -> str:
    out = syl[0] if syl else ''
    for s in syl[1:]:
        out += ("'" if plain(s)[:1].lower() in 'aoe' else '') + s
    return out


NUM = set('一二两三四五六七八九十几这那每半')
def context_reading(zh: str, i: int, cur: str) -> str:
    """Chữ đa âm đứng một mình — chọn cách đọc theo chữ trước/sau."""
    c, prev, nxt = zh[i], zh[i - 1] if i else '', zh[i + 1] if i + 1 < len(zh) else ''
    if c == '得':                       # bổ ngữ: 说得很好 de; 得 + động từ (phải) děi hiếm → để de
        return 'de'
    if c == '地':                       # 高兴地笑 de; 在地上 / 地下 dì
        return 'dì' if prev in '在的土草' or nxt in '上下里图方铁球' else 'de'
    if c == '长':                       # 长得 / 长大 zhǎng; 很长 cháng
        return 'zhǎng' if nxt in '得大高' or prev in '校部组班家首' else 'cháng'
    if c == '只':                       # 一只猫 zhī; 只有 zhǐ
        return 'zhī' if prev in NUM else 'zhǐ'
    if c == '还':                       # 还书 / 还钱 huán
        return 'huán' if nxt in '书钱给' else 'hái'
    if c == '着':                       # 着急 / 睡着 zháo → là từ riêng; còn lại zhe
        return 'zháo' if prev in '睡找' else cur
    return cur

def to_pinyin(zh: str) -> str:
    # pinyin cả câu 1 lần → pypinyin xét ngữ cảnh chữ đa âm (还 hái/huán, 得 de/děi, 都 dōu/dū…)
    per_char = [p[0] for p in pinyin(zh, style=Style.TONE, errors=lambda s: list(s))]
    if len(per_char) != len(zh):
        per_char = [pinyin(c, style=Style.TONE)[0][0] for c in zh]
    out, pos = [], 0
    for tok in tokens(zh):
        syl = per_char[pos:pos + len(tok)]; pos += len(tok)
        if all(c in PUNCT or c.isspace() for c in tok):
            if out: out[-1] += tok.translate(str.maketrans('，。！？、：；', ',.!?,:;')).replace('……', '…').replace('——', ' —')
            continue
        if re.fullmatch(r'[0-9A-Za-z〇]+', tok):
            out.append(tok); continue
        off = words.get(tok, {}).get('pinyin', '')
        # từ vựng HSK: dùng pinyin chính thức (thanh nhẹ māma, tên riêng Běijīng), cắt theo độ dài âm tiết
        if off and ' / ' not in off and plain(off).lower() == plain(''.join(syl)).lower():
            cut, parts = 0, []
            for s in syl:
                parts.append(off[cut:cut + len(s)]); cut += len(s)
            syl = parts
        if len(tok) == 1:
            syl = [context_reading(zh, pos - 1, syl[0])]
        out.append(join_syl(syl))
    s = ' '.join(out)
    s = re.sub(r'(["“‘])\s+', r'\1', s).replace('——', ' —')
    return s[:1].upper() + s[1:]


core = lambda h: h.replace('…', '')
data, errors, seen = {}, [], set()
for path in sorted(glob.glob('sentences/hsk*.tsv')):
    for n, line in enumerate(open(path, encoding='utf-8'), 1):
        line = line.rstrip('\n')
        if not line.strip() or line.startswith('#'):
            continue
        parts = line.split('\t')
        if len(parts) != 5:
            errors.append(f'{path}:{n} cần 5 cột, có {len(parts)}'); continue
        han, z1, v1, z2, v2 = (p.strip() for p in parts)
        if han not in words:
            errors.append(f'{path}:{n} "{han}" không có trong bộ từ'); continue
        if han in seen:
            errors.append(f'{path}:{n} "{han}" bị lặp'); continue
        seen.add(han)
        for z in (z1, z2):
            if core(han) not in z:
                errors.append(f'{path}:{n} câu "{z}" không chứa "{han}"')
        data[han] = [[z1, to_pinyin(z1), v1], [z2, to_pinyin(z2), v2]]

json.dump(data, open('../src/data/sentences.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
by_lv = {}
for h in data:
    by_lv[words[h]['level']] = by_lv.get(words[h]['level'], 0) + 1
print(f'✓ {len(data)} từ có câu ví dụ ({2 * len(data)} câu) · theo cấp {dict(sorted(by_lv.items()))}')
for e in errors:
    print('✗', e)
