import { useEffect, useMemo, useRef, useState } from 'react'
import { recordAnswer } from '../lib/progress'
import { checkHan, meaning, type Word } from '../lib/words'
import { LevelTag, Speak } from './WordCard'
import Examples from './Examples'

/**
 * Gõ chữ Hán theo nghĩa — kiểu bảng Excel: STT · Giải thích · Từ mới (tự gõ) · Check True/False.
 * Gõ bằng bộ gõ tiếng Trung (pinyin) của máy/điện thoại. Chữ đã gõ được lưu lại, làm dở mai làm tiếp.
 */
const PER = 20
const TYPED_KEY = 'hsk.typed'
const LESSON_KEY = 'hsk.typing.lesson'

export default function Typing({ pool, onDone }: { pool: Word[]; onDone: () => void }) {
  const lessons = Math.max(1, Math.ceil(pool.length / PER))
  const [lesson, setLesson] = useState(() => Math.min(Number(localStorage.getItem(LESSON_KEY + pool.length)) || 0, lessons - 1))
  const [typed, setTyped] = useState<Record<string, string>>(() => JSON.parse(localStorage.getItem(TYPED_KEY) ?? '{}'))
  const [left, setLeft] = useState<Set<string>>(new Set())        // ô đã rời khỏi / bấm Enter → mới báo False
  const [reveal, setReveal] = useState<Set<string>>(new Set())    // ô đang xem đáp án
  const [hintPinyin, setHintPinyin] = useState(false)
  const recorded = useRef(new Set<string>())
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  const rows = useMemo(() => pool.slice(lesson * PER, lesson * PER + PER), [pool, lesson])
  useEffect(() => { localStorage.setItem(LESSON_KEY + pool.length, String(lesson)) }, [lesson, pool.length])
  useEffect(() => { localStorage.setItem(TYPED_KEY, JSON.stringify(typed)) }, [typed])

  const status = (w: Word): 'empty' | 'true' | 'false' | 'typing' => {
    const v = typed[w.han] ?? ''
    if (!v.trim()) return 'empty'
    if (checkHan(v, w)) return 'true'
    return left.has(w.han) ? 'false' : 'typing'
  }
  const score = rows.filter(w => status(w) === 'true').length
  const done = rows.filter(w => ['true', 'false'].includes(status(w))).length

  function submit(w: Word, k: number, move: boolean) {
    const v = typed[w.han] ?? ''
    if (v.trim()) {
      setLeft(s => new Set(s).add(w.han))
      if (!recorded.current.has(w.han)) {               // mỗi từ ghi kết quả 1 lần / phiên
        recorded.current.add(w.han)
        recordAnswer(w.han, checkHan(v, w))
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
    setTyped(t => { const c = { ...t }; for (const w of rows) delete c[w.han]; return c })
    setLeft(new Set()); setReveal(new Set()); recorded.current.clear()
    inputs.current[0]?.focus()
  }
  const toggleReveal = (h: string) => setReveal(s => { const c = new Set(s); if (c.has(h)) c.delete(h); else c.add(h); return c })

  return (
    <div className="typing">
      <div className="toolbar">
        <button className="ghost sm" onClick={() => goLesson(lesson - 1)} disabled={lesson === 0} aria-label="Bài trước">←</button>
        <select value={lesson} onChange={e => goLesson(Number(e.target.value))} aria-label="Chọn bài">
          {Array.from({ length: lessons }, (_, i) => (
            <option key={i} value={i}>Bài {i + 1} · từ {i * PER + 1}–{Math.min(pool.length, i * PER + PER)}</option>
          ))}
        </select>
        <button className="ghost sm" onClick={() => goLesson(lesson + 1)} disabled={lesson >= lessons - 1} aria-label="Bài sau">→</button>
        <label className="check"><input type="checkbox" checked={hintPinyin} onChange={e => setHintPinyin(e.target.checked)} /> Gợi ý pinyin</label>
        <span className="score">✓ {score} / {rows.length}{done > score && <span className="bad-n"> · sai {done - score}</span>}</span>
      </div>
      <p className="sub">Đọc nghĩa, gõ chữ Hán bằng bộ gõ tiếng Trung (gõ pinyin rồi chọn chữ). Bấm <kbd>Enter</kbd> để chấm và sang dòng dưới.</p>

      <div className="sheet" role="table" aria-label="Bảng gõ chữ Hán">
        <div className="sheet-row head" role="row">
          <span role="columnheader">STT</span>
          <span role="columnheader">Giải thích</span>
          <span role="columnheader">Từ mới (gõ chữ Hán)</span>
          <span role="columnheader">Check</span>
        </div>
        {rows.map((w, k) => {
          const st = status(w)
          const show = reveal.has(w.han) || st === 'true'
          return (
            <div key={w.han} className={`sheet-row ${st}`} role="row">
              <span className="stt">{lesson * PER + k + 1}</span>
              <span className="vi">
                {meaning(w)} <LevelTag level={w.level} />
                {hintPinyin && st !== 'true' && <small className="pinyin">{w.pinyin}</small>}
              </span>
              <span className="cell-input">
                <input
                  ref={el => { inputs.current[k] = el }}
                  value={typed[w.han] ?? ''} lang="zh-CN" autoComplete="off" autoCorrect="off" spellCheck={false}
                  aria-label={`Chữ Hán của: ${meaning(w)}`}
                  onChange={e => { const v = e.target.value; setTyped(t => ({ ...t, [w.han]: v })); setLeft(s => { const c = new Set(s); c.delete(w.han); return c }) }}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); submit(w, k, true) } }}
                  onBlur={() => submit(w, k, false)}
                />
                {show && (
                  <span className="answer">
                    <b className="han">{w.han}</b> <span className="pinyin">{w.pinyin}</span> <Speak text={w.han} />
                  </span>
                )}
                {show && <Examples han={w.han} compact />}
              </span>
              <span className="chk">
                {st === 'true' && <span className="tf true">True</span>}
                {st === 'false' && <span className="tf false">False</span>}
                {st !== 'true' && (
                  <button className="icon-btn sm" onClick={() => toggleReveal(w.han)} title="Xem đáp án" aria-label={`Xem đáp án ${meaning(w)}`}>
                    {reveal.has(w.han) ? '🙈' : '👁'}
                  </button>
                )}
              </span>
            </div>
          )
        })}
      </div>

      <div className="row">
        <button className="ghost" onClick={resetLesson}>Xoá & làm lại bài này</button>
        <button onClick={() => goLesson(lesson + 1)} disabled={lesson >= lessons - 1}>Bài tiếp theo →</button>
      </div>
    </div>
  )
}
