import raw from '../data/words.json'

/** 1 từ trong "5000 từ vựng HSK-6" (chữ Hán/pinyin/cấp theo danh sách HSK 2.0 chính thức, nghĩa theo PDF) */
export interface Word {
  id: number
  han: string
  pinyin: string
  vi: string
  level: number
  /** nghĩa tiếng Anh (danh sách chính thức) — để đối chiếu khi nghĩa tiếng Việt OCR chưa chắc */
  en: string
  page: number
  /** 'match' = ghép từ chưa chắc · 'vi' = nghĩa OCR có ký tự lạ */
  check?: string[]
}

export const WORDS = raw as Word[]
export const LEVELS = [1, 2, 3, 4, 5, 6] as const

/** Nghĩa người dùng tự sửa (đè lên nghĩa OCR) */
const EDIT_KEY = 'hsk.edits'
let edits: Record<string, string> = JSON.parse(localStorage.getItem(EDIT_KEY) ?? '{}')   // khoá = chữ Hán

export function meaning(w: Word): string {
  return edits[w.han] ?? w.vi
}
export function saveMeaning(w: Word, vi: string) {
  const v = vi.trim()
  if (!v || v === w.vi) delete edits[w.han]
  else edits[w.han] = v
  localStorage.setItem(EDIT_KEY, JSON.stringify(edits))
}
export const isEdited = (w: Word) => w.han in edits

export function byLevels(levels: number[]): Word[] {
  const set = new Set(levels)
  return WORDS.filter(w => set.has(w.level))
}

/** Chỉ chữ Hán (bỏ "…" trong "…分之…") */
export const hanChars = (s: string) => [...s].filter(c => /\p{Script=Han}/u.test(c))

export function shuffle<T>(a: T[]): T[] {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!]
  }
  return b
}

/** Chuẩn hoá câu trả lời gõ chữ Hán: bỏ khoảng trắng, dấu câu, "…" (…分之… gõ 分之 vẫn đúng) */
export const normHan = (s: string) => s.normalize('NFKC').replace(/[\s.,，。、…·'"!?！？;；:：()（）]/g, '')

/** Gõ chữ Hán đúng chưa — so với chữ Hán của từ */
export function checkHan(input: string, w: Word): boolean {
  const a = normHan(input)
  return a.length > 0 && a === normHan(w.han)
}
