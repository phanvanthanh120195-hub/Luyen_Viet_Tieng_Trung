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

def tokens(zh: str, target: str = '') -> list[str]:
    """Tách câu bằng jieba (từ HSK được ưu tiên). Từ đang học luôn là một từ riêng: 这本书|记载 chứ không phải 书记|载."""
    if len(target) > 1 and target in zh:
        i = zh.index(target)
        return tokens(zh[:i]) + [target] + tokens(zh[i + len(target):])
    # 可以为他担保 = 可以|为, không phải 可|以为
    return [t for part in re.split(r'(可以(?=为))', zh) if part for tok in jieba.cut(part, HMM=False) for t in split_known(tok)]


def split_known(tok: str) -> list[str]:
    """jieba hay gộp dài (很漂亮, 洗衣服, 女朋友): tách ra để phần là từ HSK dùng đúng pinyin chính thức."""
    if tok in words or tok in KEEP or len(tok) < 2:
        return [tok]
    if tok in ('看门', '刀把', '一场', '这场', '那场', '花都', '要为', '得有', '一数', '纸卷', '线长', '地拉', '地走了'):
        return list(tok)
    if tok[-1] in '得地' and tok not in ('取得', '赢得', '获得', '不得', '草地', '大地', '田地', '各地', '随地', '当地', '目的地'):
        return [*split_known(tok[:-1]), tok[-1]]    # 坐得, 深深地 → trợ từ de
    if len(tok) == 2:
        return [tok]
    best = None
    for n in range(len(tok) - 1, 1, -1):            # từ HSK dài nhất nằm trong tok; ưu tiên phía cuối
        for i in range(len(tok) - n, -1, -1):
            if tok[i:i + n] in words and '(' not in words[tok[i:i + n]]['pinyin']:
                best = (i, n); break
        if best: break
    if not best:
        return [tok]
    i, n = best
    return [t for t in (*split_known(tok[:i]), tok[i:i + n], *split_known(tok[i + n:])) if t]


KEEP = {'一模一样'}                                  # cụm không được tách


def join_syl(syl: list[str]) -> str:
    out = syl[0] if syl else ''
    for s in syl[1:]:
        out += ("'" if plain(s)[:1].lower() in 'aoe' else '') + s
    return out


NUM = set('一二两三四五六七八九十几这那每半')
ER_FULL = {'女儿', '婴儿', '幼儿', '幼儿园', '孤儿', '胎儿', '儿子', '儿童', '男儿', '少儿'}   # 儿 đọc trọn âm ér
SHOW = set('赛影演晚音球考戏')

def context_reading(zh: str, i: int, cur: str) -> str:
    """Chữ đa âm đứng một mình — chọn cách đọc theo chữ trước/sau."""
    c, prev, nxt = zh[i], zh[i - 1] if i else '', zh[i + 1] if i + 1 < len(zh) else ''
    rest = zh[i + 1:i + 5]
    if c == '了':                       # 吃不了 liǎo; còn lại le
        return 'liǎo' if prev in '不得' and zh[max(0, i - 2):i] not in ('他得', '她得', '我得', '你得') and prev == '不' else 'le'
    if c == '得':
        if nxt in '了过冠奖第病金亚满' and nxt:   # 得了癌症, 得第一 dé
            return 'dé'
        if prev in '就总还也都我你他她们' and prev:  # 我得走了 děi
            return 'děi'
        return 'de'                     # bổ ngữ: 说得很好
    if c == '地':                       # 高兴地笑 de; 在地上 / 地下 dì
        return 'dì' if prev in '在的土草' or nxt in '上下里图方铁球' else 'de'
    if c == '长':                       # 长得 / 长大 zhǎng; 很长 cháng
        return 'zhǎng' if nxt in '得大高出满' and nxt or prev in '校部组班家首' and prev else 'cháng'
    if c == '只':                       # 一只猫 zhī; 只有 zhǐ
        return 'zhī' if prev in NUM and nxt != '不' else 'zhǐ'
    if c == '还':                       # 还书 / 还钱 huán
        return 'huán' if nxt and nxt in '书钱给' else 'hái'
    if c == '着':                       # 睡着 zháo; còn lại zhe
        return 'zháo' if prev and prev in '睡找' else 'zhe'
    if c == '场':                       # 一场大雨, 一场战争 cháng; 一场电影 chǎng
        return 'cháng' if prev and prev in NUM and not set(zh[i + 1:i + 7]) & SHOW else 'chǎng'
    if c == '数':                       # 从一数到十 shǔ; 三个数 shù
        return 'shǔ' if nxt and nxt in '到了一' else 'shù'
    if c == '为':                       # 评为, 成为 wéi; 为大家服务 wèi
        if prev and prev in '评成认选当称视分改变列命名作升译定誉拔' or re.search(r'(称|任命|选|视|评|推举)[他她它我你]们?$', zh[:i]):
            return 'wéi'
        return 'wèi'
    if c == '种':                       # 这种, 两种 zhǒng; 种树 zhòng
        return 'zhǒng' if prev and (prev in NUM or prev in '各多某有') else 'zhòng'
    if c == '中' and nxt == '了':        # 中了大奖 zhòng
        return 'zhòng'
    if c == '假':                       # 三天假, 我的假。 jià; 假的 jiǎ
        return 'jià' if prev and prev in '天的' and nxt in '。，' else 'jiǎ'
    if c == '倒':                       # 倒时差 dǎo; 倒了一杯水 dào
        return 'dǎo' if '时差' in zh[i:i + 5] else 'dào'
    if c == '量':                       # 量血压 liáng; 词汇量 liàng
        return 'liàng' if nxt in '。，很大' else 'liáng'
    if c == '干':                       # 油漆还没干 gān; 你在干什么 gàn
        return 'gān' if nxt == '。' else 'gàn'
    if c == '扎':                       # 扎辫子 zā; 针扎 zhā
        return 'zā' if '辫' in rest + zh[i + 5:i + 8] else 'zhā'
    if c == '吐':                       # 想吐 tù; 吐出来 tǔ
        return 'tù' if prev == '想' else 'tǔ'
    if c == '扇':                       # 扇扇子 shān
        return 'shān'
    if c == '一':
        return 'yī'
    if c == '不':
        return 'bù'
    return cur

def to_pinyin(zh: str, target: str = '') -> str:
    # đọc cả câu 1 lần → pypinyin xét ngữ cảnh cho chữ đứng một mình không có trong bộ từ
    per_char = [p[0] for p in pinyin(zh, style=Style.TONE, errors=lambda s: list(s))]
    if len(per_char) != len(zh):
        per_char = [pinyin(c, style=Style.TONE)[0][0] for c in zh]
    out, pos = [], 0
    for tok in tokens(zh, target):
        start = pos; pos += len(tok)
        if all(c in PUNCT or c.isspace() for c in tok):
            if out: out[-1] += tok.translate(str.maketrans('，。！？、：；', ',.!?,:;')).replace('……', '…').replace('——', ' —')
            continue
        if re.fullmatch(r'[0-9A-Za-z〇]+', tok):
            out.append(tok); continue
        if tok == '儿' and out:         # 花儿, 画儿 → huār, huàr
            out[-1] += 'r'; continue
        if tok in TOKEN:
            out.append(TOKEN[tok]); continue
        off = words.get(tok, {}).get('pinyin', '')
        if len(tok) > 1 and off and ' / ' not in off and '(' not in off:
            out.append(off.replace(' ', '')); continue   # từ HSK: pinyin chính thức
        if len(tok) == 1:
            out.append(context_reading(zh, start, SINGLE.get(tok) or per_char[start])); continue
        syl = [p[0] for p in pinyin(tok, style=Style.TONE)]
        if len(syl) != len(tok):
            syl = per_char[start:pos]
        syl = [context_reading(zh, start + k, s) if tok[k] in '了一不' or tok[k] == '为' and k and tok[k-1] in '评选称视任' else s for k, s in enumerate(syl)]
        if tok[-1] == '儿' and tok not in ER_FULL:
            syl = syl[:-2] + [syl[-2] + 'r']
        out.append(join_syl(syl))
    s = ' '.join(out)
    s = re.sub(r'\s*([“‘])\s*', r' \1', s).strip().replace('——', ' —')
    return s[:1].upper() + s[1:]

# cách đọc cố định của chữ đứng một mình (pypinyin hay chọn nhầm)
SINGLE = {'嗯': 'ēn', '谁': 'shéi', '颇': 'pō', '切': 'qiē', '盛': 'chéng', '卷': 'juǎn', '劈': 'pī', '挨': 'ái', '铺': 'pū', '教': 'jiāo', '看': 'kàn', '把': 'bǎ', '没': 'méi', '都': 'dōu',
          '弹': 'tán', '转': 'zhuàn', '相': 'xiàng', '钉': 'dìng', '缝': 'féng', '撒': 'sǎ', '晕': 'yùn', '觉': 'jiào', '还': 'hái'}


# từ ngoài bộ HSK mà pypinyin đọc sai
TOKEN = {'一卷': 'yījuǎn', '两只': 'liǎngzhī', '太长': 'tàicháng', '最长': 'zuìcháng', '长裙': 'chángqún', '切菜': 'qiēcài',
         '数一数': 'shǔyīshǔ', '调成': 'tiáochéng', '薄膜': 'bómó', '落下': 'luòxià', '睡不着': 'shuìbùzháo', '背着': 'bēizhe', '颇感': 'pōgǎn', '劈柴': 'pīchái', '说得对': 'shuō de duì'}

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
        data[han] = [[z1, to_pinyin(z1, core(han)), v1], [z2, to_pinyin(z2, core(han)), v2]]

json.dump(data, open('../src/data/sentences.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
by_lv = {}
for h in data:
    by_lv[words[h]['level']] = by_lv.get(words[h]['level'], 0) + 1
print(f'✓ {len(data)} từ có câu ví dụ ({2 * len(data)} câu) · theo cấp {dict(sorted(by_lv.items()))}')
for e in errors:
    print('✗', e)
