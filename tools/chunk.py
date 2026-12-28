"""In 1 đợt từ (để soạn câu): python chunk.py <cấp> <đợt> [cỡ=100] — bỏ qua từ đã có câu."""
import json, sys
lv, n = int(sys.argv[1]), int(sys.argv[2]); size = int(sys.argv[3]) if len(sys.argv) > 3 else 100
w = [x for x in json.load(open('../src/data/words.json', encoding='utf-8')) if x['level'] == lv]
part = w[n * size:(n + 1) * size]
print(f'HSK{lv} đợt {n}: {len(part)} từ ({n * size + 1}–{n * size + len(part)} / {len(w)})')
print(' | '.join(f"{x['han']} {x['vi']}" for x in part))
