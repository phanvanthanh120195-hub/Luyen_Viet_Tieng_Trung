import { useEffect, useState } from 'react'
import { normHan } from './words'

/** [câu chữ Hán, pinyin, dịch tiếng Việt] — tools/sentences/*.tsv → src/data/sentences.json */
export type Sentence = [zh: string, py: string, vi: string]
export type SentenceMap = Record<string, Sentence[]>

let cache: SentenceMap | null = null
let loading: Promise<SentenceMap> | null = null

/** Tải riêng (không nằm trong gói chính) — vài trăm KB, chỉ tải khi cần */
export function loadSentences(): Promise<SentenceMap> {
  if (cache) return Promise.resolve(cache)
  loading ??= import('../data/sentences.json').then(m => (cache = m.default as unknown as SentenceMap))
  return loading
}

export function useSentences(): SentenceMap | null {
  const [s, setS] = useState<SentenceMap | null>(cache)
  useEffect(() => { if (!cache) loadSentences().then(setS) }, [])
  return s
}

/** Chấm câu gõ: bỏ khoảng trắng & dấu câu rồi so */
export const checkSentence = (input: string, zh: string) => normHan(input).length > 0 && normHan(input) === normHan(zh)

/**
 * So từng chữ (LCS): đánh dấu chữ nào trong đáp án người học gõ đúng vị trí tương ứng.
 * Trả về [chữ, có trong bài làm?][] — để tô đỏ chữ thiếu/sai.
 */
export function diffChars(input: string, answer: string): [string, boolean][] {
  const a = [...normHan(input)]
  const b = [...answer]
  const bi = b.map((c, i) => ({ c, i })).filter(x => normHan(x.c).length > 0)
  const n = a.length, m = bi.length
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i]![j] = a[i] === bi[j]!.c ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
  const hit = new Set<number>()
  let i = 0, j = 0
  while (i < n && j < m) {
    if (a[i] === bi[j]!.c) { hit.add(bi[j]!.i); i++; j++ }
    else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++
    else j++
  }
  return b.map((c, k) => [c, hit.has(k) || normHan(c).length === 0])
}
