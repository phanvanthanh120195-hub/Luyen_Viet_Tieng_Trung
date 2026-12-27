import { useEffect, useMemo, useRef, useState } from 'react'
import { recordAnswer } from '../lib/progress'
import { checkSentence, diffChars, useSentences, type Sentence } from '../lib/sentences'
import type { Word } from '../lib/words'
import { Highlight } from './Examples'
import { LevelTag, Speak } from './WordCard'

/**
 * Luyện câu — kiểu bảng Excel: cho câu tiếng Việt, tự gõ câu chữ Hán, Check True/False.
 * Sai thì hiện đáp án, chữ gõ thiếu/sai tô đỏ.
 */
const PER = 10
const TYPED_KEY = 'hsk.typedSentences'
const LESSON_KEY = 'hsk.sentence.lesson'

interface Item { key: string; word: Word; s: Sentence }

export default function Sentences({ pool, onDone }: { pool: Word[]; onDone: () => void }) {
  const map = useSentences()
  const items = useMemo<Item[]>(() => (map ? pool.flatMap(w => (map[w.han] ?? []).map((s, k) => ({ key: `${w.han}#${k}`, word: w, s }))) : []), [map, pool])
  const lessons = Math.max(1, Math.ceil(items.length / PER))
  const [lesson, setLesson] = useState(() => Number(localStorage.getItem(LESSON_KEY + pool.length)) || 0)
  const [typed, setTyped] = useState<Record<string, string>>(() => JSON.parse(localStorage.getItem(TYPED_KEY) ?? '{}'))
  const [left, setLeft] = useState<Set<string>>(new Set())
  const [reveal, setReveal] = useState<Set<string>>(new Set())
  const [hintPinyin, setHintPinyin] = useState(false)
  const recorded = useRef(new Set<string>())
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  const cur = Math.min(lesson, lessons - 1)
  const rows = items.slice(cur * PER, cur * PER + PER)
  useEffect(() => { localStorage.setItem(LESSON_KEY + pool.length, String(cur)) }, [cur, pool.length])
  useEffect(() => { localStorage.setItem(TYPED_KEY, JSON.stringify(typed)) }, [typed])

  if (!map) return <div className="panel center"><p>Đang tải câu ví dụ…</p></div>
  if (!items.length) return <div className="panel center"><h2>Chưa có câu ví dụ cho cấp đang chọn</h2><p className="sub">Hiện đã có câu cho HSK1–3; các cấp khác đang được bổ sung.</p></div>

  const status = (it: Item) => {
    const v = typed[it.key] ?? ''
    if (!v.trim()) return 'empty'
    if (checkSentence(v, it.s[0])) return 'true'
    return left.has(it.key) ? 'false' : 'typing'
  }
  const score = rows.filter(r => status(r) === 'true').length
  const wrong = rows.filter(r => status(r) === 'false').length

  function submit(it: Item, k: number, move: boolean) {
    const v = typed[it.key] ?? ''
    if (v.trim()) {
      setLeft(s => new Set(s).add(it.key))
      if (!recorded.current.has(it.key)) {
        recorded.current.add(it.key)
        recordAnswer(it.word.han, checkSentence(v, it.s[0]))
        onDone()
      }
    }
    if (move) inputs.current[k + 1]?.focus()
  }
  function goLesson(n: number) {
    setLesson(Math.max(0, Math.min(lessons - 1, n)))
    setLeft(new Set()); setReveal(new Set()); recorded.current.clear()
  }
  function resetLesson() {
    setTyped(t => { const c = { ...t }; for (const r of rows) delete c[r.key]; return c })
    setLeft(new Set()); setReveal(new Set()); recorded.current.clear()
    inputs.current[0]?.focus()
  }

  return (
    <div className="typing">
      <div className="toolbar">
        <button className="ghost sm" onClick={() => goLesson(cur - 1)} disabled={cur === 0} aria-label="Bài trước">←</button>
        <select value={cur} onChange={e => goLesson(Number(e.target.value))} aria-label="Chọn bài">
          {Array.from({ length: lessons }, (_, i) => <option key={i} value={i}>Bài {i + 1} · câu {i * PER + 1}–{Math.min(items.length, i * PER + PER)}</option>)}
        </select>
        <button className="ghost sm" onClick={() => goLesson(cur + 1)} disabled={cur >= lessons - 1} aria-label="Bài sau">→</button>
        <label className="check"><input type="checkbox" checked={hintPinyin} onChange={e => setHintPinyin(e.target.checked)} /> Gợi ý pinyin</label>
        <span className="score">✓ {score} / {rows.length}{wrong > 0 && <span className="bad-n"> · sai {wrong}</span>}</span>
      </div>
      <p className="sub">Đọc câu tiếng Việt, gõ lại bằng chữ Hán (không cần gõ dấu câu). <kbd>Enter</kbd> để chấm. Cách nói khác vẫn có thể đúng — đáp án chỉ là một cách.</p>

      <div className="sheet sentences" role="table" aria-label="Bảng luyện câu">
        <div className="sheet-row head" role="row">
          <span role="columnheader">STT</span>
          <span role="columnheader">Dịch</span>
          <span role="columnheader">Câu chữ Hán (tự gõ)</span>
          <span role="columnheader">Check</span>
        </div>
        {rows.map((it, k) => {
          const st = status(it)
          const show = reveal.has(it.key) || st === 'true' || st === 'false'
          return (
            <div key={it.key} className={`sheet-row ${st}`} role="row">
              <span className="stt">{cur * PER + k + 1}</span>
              <span className="vi">
                {it.s[2]}
                <small className="muted">từ: <b className="han-sm">{it.word.han}</b> <LevelTag level={it.word.level} /></small>
                {hintPinyin && st !== 'true' && <small className="pinyin">{it.s[1]}</small>}
              </span>
              <span className="cell-input">
                <input
                  ref={el => { inputs.current[k] = el }} value={typed[it.key] ?? ''} lang="zh-CN"
                  autoComplete="off" autoCorrect="off" spellCheck={false} aria-label={`Gõ câu: ${it.s[2]}`}
                  onChange={e => { const v = e.target.value; setTyped(t => ({ ...t, [it.key]: v })); setLeft(s => { const c = new Set(s); c.delete(it.key); return c }) }}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); submit(it, k, true) } }}
                  onBlur={() => submit(it, k, false)}
                />
                {show && (
                  <span className="answer sent">
                    <span className="han">
                      {st === 'false'
                        ? diffChars(typed[it.key] ?? '', it.s[0]).map(([c, ok], i) => <span key={i} className={ok ? '' : 'miss'}>{c}</span>)
                        : <Highlight zh={it.s[0]} word={it.word.han} />}
                    </span>
                    <span className="pinyin">{it.s[1]} <Speak text={it.s[0]} /></span>
                  </span>
                )}
              </span>
              <span className="chk">
                {st === 'true' && <span className="tf true">True</span>}
                {st === 'false' && <span className="tf false">False</span>}
                {st === 'empty' && (
                  <button className="icon-btn sm" onClick={() => setReveal(s => { const c = new Set(s); if (c.has(it.key)) c.delete(it.key); else c.add(it.key); return c })} title="Xem đáp án" aria-label="Xem đáp án">
                    {reveal.has(it.key) ? '🙈' : '👁'}
                  </button>
                )}
              </span>
            </div>
          )
        })}
      </div>

      <div className="row">
        <button className="ghost" onClick={resetLesson}>Xoá & làm lại bài này</button>
        <button onClick={() => goLesson(cur + 1)} disabled={cur >= lessons - 1}>Bài tiếp theo →</button>
      </div>
    </div>
  )
}
