/**
 * Tiến độ học — lưu trong trình duyệt (localStorage).
 * Flashcard: hộp Leitner 0–5; nhớ → lên hộp, quên → về hộp 0. Hộp càng cao càng lâu mới ôn lại.
 */
import type { Word } from './words'

export const INTERVAL_DAYS = [0, 1, 3, 7, 14, 30] as const
const DAY = 86_400_000

export interface CardState { box: number; due: number; seen: number; wrong: number }
/** Khoá theo CHỮ HÁN (không theo id) — tạo lại dữ liệu từ PDF thì id có thể đổi, chữ Hán thì không */
interface Store { cards: Record<string, CardState>; quiz: Record<string, { ok: number; bad: number }>; days: Record<string, number> }

const KEY = 'hsk.progress'
const load = (): Store => ({ cards: {}, quiz: {}, days: {}, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') })
let store = load()
const save = () => localStorage.setItem(KEY, JSON.stringify(store))
const today = () => new Date().toLocaleDateString('sv')   // YYYY-MM-DD theo giờ máy

function bumpDay() { store.days[today()] = (store.days[today()] ?? 0) + 1 }

export const card = (id: string): CardState | undefined => store.cards[id]
export const isLearned = (id: string) => (store.cards[id]?.box ?? 0) >= 3

/** Đánh giá 1 thẻ: nhớ / chưa nhớ */
export function review(id: string, remembered: boolean, now = Date.now()) {
  const c = store.cards[id] ?? { box: 0, due: now, seen: 0, wrong: 0 }
  c.seen++
  if (remembered) c.box = Math.min(5, c.box + 1)
  else { c.box = 0; c.wrong++ }
  c.due = now + INTERVAL_DAYS[c.box]! * DAY
  store.cards[id] = c
  bumpDay(); save()
}

/** Ghi kết quả trắc nghiệm / luyện viết (từ sai → vào danh sách ôn) */
export function recordAnswer(id: string, ok: boolean) {
  const q = store.quiz[id] ?? { ok: 0, bad: 0 }
  if (ok) q.ok++
  else q.bad++
  store.quiz[id] = q
  if (!ok) {                                   // sai thì đưa thẻ về hộp 0 để flashcard ôn lại
    const c = store.cards[id]
    if (c) { c.box = 0; c.due = Date.now() }
  }
  bumpDay(); save()
}

/** Từ hay sai: sai nhiều hơn đúng gần đây */
export const isWeak = (id: string) => { const q = store.quiz[id]; return !!q && q.bad > 0 && q.bad >= q.ok }

/** Hàng đợi flashcard: thẻ đến hạn trước, rồi tối đa `newLimit` thẻ mới (theo thứ tự trong sách) */
export function flashQueue(words: Word[], newLimit: number, now = Date.now()): Word[] {
  const due = words.filter(w => store.cards[w.han] && store.cards[w.han]!.due <= now)
    .sort((a, b) => store.cards[a.han]!.due - store.cards[b.han]!.due)
  const fresh = words.filter(w => !store.cards[w.han]).slice(0, newLimit)
  return [...due, ...fresh]
}

export function stats(words: Word[]) {
  let learned = 0, started = 0, due = 0
  const now = Date.now()
  for (const w of words) {
    const c = store.cards[w.han]
    if (!c) continue
    started++
    if (c.box >= 3) learned++
    if (c.due <= now) due++
  }
  return { total: words.length, started, learned, due, weak: words.filter(w => isWeak(w.han)).length, todayCount: store.days[today()] ?? 0, streak: streak() }
}

/** Số ngày liên tiếp có học (tính tới hôm nay hoặc hôm qua) */
function streak(): number {
  let n = 0
  const d = new Date()
  if (!store.days[today()]) d.setDate(d.getDate() - 1)
  while (store.days[d.toLocaleDateString('sv')]) { n++; d.setDate(d.getDate() - 1) }
  return n
}

export function exportProgress(): string { return JSON.stringify({ progress: store, edits: JSON.parse(localStorage.getItem('hsk.edits') ?? '{}') }) }
export function importProgress(json: string) {
  const d = JSON.parse(json)
  if (!d.progress?.cards) throw new Error('File không đúng định dạng')
  localStorage.setItem(KEY, JSON.stringify(d.progress))
  localStorage.setItem('hsk.edits', JSON.stringify(d.edits ?? {}))
  store = load()
}
export function resetProgress() { localStorage.removeItem(KEY); store = load() }
