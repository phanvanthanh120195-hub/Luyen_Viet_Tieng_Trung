import { beforeAll, describe, expect, it } from 'vitest'

// localStorage giả (chạy test trong Node)
const mem = new Map<string, string>()
globalThis.localStorage = {
  getItem: k => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, String(v)), removeItem: k => void mem.delete(k),
  clear: () => mem.clear(), key: () => null, length: 0,
} as Storage

let P: typeof import('../src/lib/progress')
let Q: typeof import('../src/lib/quiz')
let W: typeof import('../src/lib/words')
beforeAll(async () => {
  P = await import('../src/lib/progress'); Q = await import('../src/lib/quiz'); W = await import('../src/lib/words')
})

describe('dữ liệu', () => {
  it('đủ ~5000 từ, cấp 1–6, có chữ Hán/pinyin/nghĩa, không trùng id', () => {
    expect(W.WORDS.length).toBeGreaterThan(4800)
    expect(new Set(W.WORDS.map(w => w.id)).size).toBe(W.WORDS.length)
    for (const w of W.WORDS) {
      expect(w.han.length).toBeGreaterThan(0)
      expect(w.pinyin.length).toBeGreaterThan(0)
      expect(w.level).toBeGreaterThanOrEqual(1)
      expect(w.level).toBeLessThanOrEqual(6)
    }
    expect(W.WORDS.filter(w => !w.vi).length).toBe(0)
    expect(new Set(W.WORDS.map(w => w.han)).size).toBe(W.WORDS.length)   // tiến độ khoá theo chữ Hán
  })
})

describe('trắc nghiệm', () => {
  it('4 đáp án khác nhau, đúng 1 đáp án là từ hỏi, không 2 nghĩa trùng nhau', () => {
    const pool = W.byLevels([1])
    for (const w of pool.slice(0, 60)) {
      const q = Q.makeQuestion(w, pool)
      expect(q.options).toHaveLength(4)
      expect(q.options[q.answer]!.id).toBe(w.id)
      expect(new Set(q.options.map(o => o.id)).size).toBe(4)
      const heads = q.options.map(o => W.meaning(o).toLowerCase().split(/[,;(]/)[0]!.trim())
      expect(new Set(heads).size).toBe(4)
    }
  })
})

describe('flashcard (Leitner)', () => {
  it('nhớ → lên hộp và lùi ngày ôn; quên → về hộp 0, đến hạn ngay', () => {
    const now = Date.UTC(2026, 0, 1)
    const id = W.byLevels([1])[0]!.han
    P.review(id, true, now)
    expect(P.card(id)).toMatchObject({ box: 1, due: now + 86_400_000 })
    P.review(id, true, now); P.review(id, true, now)
    expect(P.card(id)!.box).toBe(3)
    expect(P.isLearned(id)).toBe(true)
    P.review(id, false, now)
    expect(P.card(id)).toMatchObject({ box: 0, due: now, wrong: 1 })
  })
  it('hàng đợi: thẻ đến hạn trước, rồi tối đa N thẻ mới', () => {
    const pool = W.byLevels([1]).slice(0, 30)
    const q = P.flashQueue(pool, 5, Date.UTC(2026, 0, 2))
    expect(q[0]!.han).toBe(pool[0]!.han)          // thẻ vừa quên đang đến hạn (hộp 0)
    expect(q.length).toBe(1 + 5)
  })
  it('sai trắc nghiệm → từ vào "hay sai"', () => {
    P.recordAnswer('猫', false)
    expect(P.isWeak('猫')).toBe(true)
    P.recordAnswer('猫', true); P.recordAnswer('猫', true)
    expect(P.isWeak('猫')).toBe(false)
  })
})

describe('gõ chữ Hán (so với đáp án)', () => {
  it('đúng chữ thì True, bỏ qua khoảng trắng / dấu câu; sai hoặc trống thì False', () => {
    const w = { han: '爸爸' } as import('../src/lib/words').Word
    expect(W.checkHan('爸爸', w)).toBe(true)
    expect(W.checkHan(' 爸 爸 。', w)).toBe(true)
    expect(W.checkHan('爸', w)).toBe(false)
    expect(W.checkHan('巴巴', w)).toBe(false)
    expect(W.checkHan('', w)).toBe(false)
    expect(W.checkHan('分之', { han: '…分之…' } as import('../src/lib/words').Word)).toBe(true)
  })
})

describe('luyện câu', () => {
  it('chấm câu bỏ qua dấu câu/khoảng trắng; tô đúng chữ thiếu', async () => {
    const S = await import('../src/lib/sentences')
    expect(S.checkSentence('我爱我的妈妈', '我爱我的妈妈。')).toBe(true)
    expect(S.checkSentence('我爱妈妈', '我爱我的妈妈。')).toBe(false)
    const d = S.diffChars('我爱妈妈', '我爱我的妈妈。')
    expect(d.filter(([, ok]) => !ok).map(([c]) => c).join('')).toBe('我的')
  })
  it('mỗi câu ví dụ chứa đúng từ của nó', async () => {
    const S = await import('../src/lib/sentences')
    const map = await S.loadSentences()
    for (const [han, list] of Object.entries(map)) {
      expect(list).toHaveLength(2)
      for (const [zh, py, vi] of list) {
        expect(zh).toContain(han.replace(/…/g, ''))
        expect(py.length).toBeGreaterThan(0)
        expect(vi.length).toBeGreaterThan(0)
      }
    }
  })
})
