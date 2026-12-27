import { meaning, shuffle, type Word } from './words'

export interface Question { word: Word; options: Word[]; answer: number }

/** Phần trước dấu phẩy/chấm phẩy — để so 2 nghĩa có "giống nhau" không */
const head = (s: string) => s.toLowerCase().split(/[,;(]/)[0]!.trim()

/**
 * 4 đáp án: 1 đúng + 3 nhiễu. Nhiễu ưu tiên cùng cấp HSK và cùng số chữ (khó đoán hơn),
 * loại các từ có nghĩa trùng với đáp án đúng để không có 2 đáp án đều đúng.
 */
export function makeQuestion(word: Word, pool: Word[], n = 4): Question {
  const right = head(meaning(word))
  const ok = (w: Word) => w.id !== word.id && w.han !== word.han && head(meaning(w)) !== right && meaning(w).length > 0
  const near = shuffle(pool.filter(w => ok(w) && w.level === word.level && [...w.han].length === [...word.han].length))
  const rest = shuffle(pool.filter(w => ok(w)))
  const picked: Word[] = []
  const seen = new Set([right])
  for (const w of [...near, ...rest]) {
    if (picked.length >= n - 1) break
    const h = head(meaning(w))
    if (seen.has(h)) continue
    seen.add(h)
    picked.push(w)
  }
  const options = shuffle([word, ...picked])
  return { word, options, answer: options.indexOf(word) }
}

export function makeQuiz(words: Word[], pool: Word[], count: number): Question[] {
  return shuffle(words).slice(0, count).map(w => makeQuestion(w, pool))
}
