"""Kiểm tra âm tiết tiếng Việt có hợp lệ không (phụ âm đầu + vần + dấu) — để bắt lỗi OCR như "cuyến", "ciúng", "tíc"."""
import re, unicodedata

ONSETS = ['ngh', 'ng', 'nh', 'ch', 'gh', 'gi', 'kh', 'ph', 'qu', 'th', 'tr',
          'b', 'c', 'd', 'đ', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x', '']
RHYMES = set('''
a ac ach ai am an ang anh ao ap at au ay ă ăc ăm ăn ăng ăp ăt â âc âm ân âng âp ât âu ây
e ec em en eng eo ep et ê êch êm ên ênh êp êt êu i ia ich iêc iêm iên iêng iêp iêt iêu im in inh ip it iu
o oa oac oach oai oam oan oang oanh oao oap oat oay oăc oăm oăn oăng oăt oc oe oen oeo oet oi om on ong ooc oong op ot
ô ôc ôi ôm ôn ông ôp ôt ơ ơi ơm ơn ơp ơt u ua uân uâng uât uây uc uê uêch uênh uêt uy uya uych uyên uyêt uynh uyp uyt uyu
ui um un ung uôc uôi uôm uôn uông uôt up ut uơ ư ưa ưc ưi ưm ưn ưng ươc ươi ươm ươn ương ươp ươt ươu ưt ưu
y yêm yên yêng yêt yêu
'''.split())
TONES = '\u0300\u0301\u0303\u0309\u0323'   # huyền sắc ngã hỏi nặng


def base(syl: str) -> str:
    """Bỏ dấu thanh (giữ ă â ê ô ơ ư đ)."""
    d = unicodedata.normalize('NFD', syl)
    return unicodedata.normalize('NFC', ''.join(c for c in d if c not in TONES))


def valid(syl: str) -> bool:
    s = base(syl.lower())
    if not s or not re.fullmatch(r'[a-zăâđêôơư]+', s):
        return True                                   # số, ký hiệu, từ nước ngoài: bỏ qua
    for on in ONSETS:
        if s.startswith(on):
            rest = s[len(on):]
            front = rest[:1] in ('e', 'ê', 'i', 'y')
            # chính tả: c/g/ng không đứng trước e ê i y (phải là k/gh/ngh); k/gh/ngh chỉ đứng trước e ê i y
            if on in ('c', 'g', 'ng') and front and not (on == 'g' and rest[:1] == 'i'):
                continue
            if on in ('k', 'gh', 'ngh') and not front:
                continue
            # c + âm đệm u/o (cuyến, cuân, coa) không có — phải là qu / kh
            if on == 'c' and re.match(r'u[aăâeêiyơ]|o[aăe]', rest) and rest not in ('ua', 'uôc', 'uôi', 'uôm', 'uôn', 'uông', 'uôt', 'ui', 'ươc', 'ươi', 'ươm', 'ươn', 'ương', 'ươp', 'ươt', 'ươu', 'ưa', 'uơ'):
                if not rest.startswith(('uô', 'ươ')):
                    continue
            if on == 'gi' and (rest == '' or ('i' + rest) in RHYMES):
                return True
            if on == 'qu' and (rest in RHYMES | {'a', 'ă', 'â', 'e', 'ê', 'i', 'y', 'ơ'} or ('u' + rest) in RHYMES):
                return True
            if rest in RHYMES:
                return True
    return False


def bad_syllables(text: str) -> list[str]:
    return [w for w in re.findall(r'[^\W\d_]+', text) if not valid(w)]


if __name__ == '__main__':
    for t in ['cuyến luyến không rời', 'ciúng hạn', 'yêu quý, quý trọng', 'quyến luyến', 'giữ gìn', 'khuya', 'tíc cực', 'nghiêng, lệch']:
        print(t, '→', bad_syllables(t))


# ---------- sửa lỗi OCR hay gặp (d/đ đọc thành ci/cl/c, qu thành cu, th thành tìn) ----------
ONSET_FIXES = [('ci', ['đi', 'đ', 'di', 'd']), ('cl', ['d', 'đ']), ('tìn', ['th']), ('tin', ['th']), ('tỉn', ['th']),
               ('cu', ['qu']), ('c', ['đ', 'd']), ('k', ['kh']), ('n', ['ng', 'nh'])]


def fix_word(word: str, freq: dict) -> str:
    if valid(word):
        return word
    low = word.lower()
    best, score = word, 0
    for bad, goods in ONSET_FIXES:
        if low.startswith(bad):
            for g in goods:
                cand = g + low[len(bad):]
                if valid(cand) and freq.get(cand, 0) > score:
                    best, score = cand, freq[cand]
    if best is not word and word[:1].isupper():
        best = best[:1].upper() + best[1:]
    return best


def fix_text(text: str, freq: dict) -> str:
    return re.sub(r'[^\W\d_]+', lambda m: fix_word(m.group(0), freq), text)


def syllable_freq(texts) -> dict:
    """Tần suất âm tiết HỢP LỆ (có dấu thanh) trong toàn bộ nghĩa — để chọn d hay đ ("dễ" nhiều, "đễ" không có)."""
    f = {}
    for t in texts:
        for w in re.findall(r'[^\W\d_]+', t.lower()):
            if valid(w):
                f[w] = f.get(w, 0) + 1
    return f
