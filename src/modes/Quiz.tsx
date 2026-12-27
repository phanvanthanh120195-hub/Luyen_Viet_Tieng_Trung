import { useEffect, useState } from 'react'
import { isWeak, recordAnswer } from '../lib/progress'
import { makeQuiz, type Question } from '../lib/quiz'
import { meaning, type Word } from '../lib/words'
import { speak } from '../lib/speak'
import { LevelTag, Meaning, Speak } from './WordCard'

type Dir = 'han-vi' | 'vi-han'
const COUNTS = [10, 20, 50]

export default function Quiz({ pool, all, onDone }: { pool: Word[]; all: Word[]; onDone: () => void }) {
  const [dir, setDir] = useState<Dir>('han-vi')
  const [count, setCount] = useState(20)
  const [pinyin, setPinyin] = useState(false)
  const [qs, setQs] = useState<Question[] | null>(null)
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [wrong, setWrong] = useState<Word[]>([])

  // Nhiễu lấy trong các cấp đang chọn; ít từ quá thì lấy thêm toàn bộ
  const distractorPool = pool.length >= 40 ? pool : all
  function start(words: Word[] = pool) {
    setQs(makeQuiz(words, distractorPool, Math.min(count, words.length)))
    setI(0); setPicked(null); setWrong([])
  }

  const q = qs?.[i]
  function choose(k: number) {
    if (!q || picked !== null) return
    setPicked(k)
    const ok = k === q.answer
    recordAnswer(q.word.han, ok)
    if (!ok) setWrong(w => [...w, q.word])
    if (dir === 'han-vi') speak(q.word.han)
    onDone()
  }
  function next() { setPicked(null); setI(n => n + 1) }

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!q) return
      if (picked === null && ['1', '2', '3', '4'].includes(e.key)) choose(Number(e.key) - 1)
      else if (picked !== null && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next() }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  if (!qs) {
    const weak = pool.filter(w => isWeak(w.han))
    return (
      <div className="panel">
        <h2>Trắc nghiệm</h2>
        <p className="sub">Chọn nghĩa đúng trong 4 đáp án. Câu sai sẽ được đưa vào "Hay sai" và vào lại hàng ôn flashcard.</p>
        <div className="field"><span>Kiểu câu hỏi</span>
          <div className="seg">
            <button className={dir === 'han-vi' ? 'on' : ''} onClick={() => setDir('han-vi')}>Chữ Hán → Tiếng Việt</button>
            <button className={dir === 'vi-han' ? 'on' : ''} onClick={() => setDir('vi-han')}>Tiếng Việt → Chữ Hán</button>
          </div>
        </div>
        <div className="field"><span>Số câu</span>
          <div className="seg">{COUNTS.map(n => <button key={n} className={count === n ? 'on' : ''} onClick={() => setCount(n)}>{n}</button>)}</div>
        </div>
        <label className="check"><input type="checkbox" checked={pinyin} onChange={e => setPinyin(e.target.checked)} /> Hiện pinyin trong câu hỏi</label>
        <div className="row">
          <button onClick={() => start()}>Bắt đầu ({pool.length.toLocaleString('vi')} từ)</button>
          {weak.length > 0 && <button className="ghost" onClick={() => start(weak)}>Ôn {weak.length} từ hay sai</button>}
        </div>
      </div>
    )
  }

  if (!q) {
    const ok = qs.length - wrong.length
    return (
      <div className="panel center">
        <div className="done-mark">{ok === qs.length ? '棒' : '好'}</div>
        <h2>{ok} / {qs.length} câu đúng</h2>
        {wrong.length > 0 && (
          <ul className="wrong-list">
            {wrong.map(w => <li key={w.id}><b>{w.han}</b> <span className="pinyin">{w.pinyin}</span> — {meaning(w)}</li>)}
          </ul>
        )}
        <div className="row">
          {wrong.length > 0 && <button onClick={() => start(wrong)}>Làm lại câu sai</button>}
          <button className={wrong.length ? 'ghost' : ''} onClick={() => start()}>Bài mới</button>
          <button className="ghost" onClick={() => setQs(null)}>Đổi cài đặt</button>
        </div>
      </div>
    )
  }

  const w = q.word
  return (
    <div className="quiz">
      <div className="toolbar">
        <span className="progress-text">Câu {i + 1} / {qs.length}</span>
        <div className="bar thin"><span style={{ width: `${(i / qs.length) * 100}%` }} /></div>
        <button className="ghost sm" onClick={() => setQs(null)}>Thoát</button>
      </div>

      <div className="question">
        <LevelTag level={w.level} />
        {dir === 'han-vi' ? (
          <>
            <span className="hanzi">{w.han}</span>
            {(pinyin || picked !== null) && <span className="pinyin">{w.pinyin} <Speak text={w.han} /></span>}
          </>
        ) : <span className="vi-big">{meaning(w)}</span>}
      </div>

      <div className="options">
        {q.options.map((o, k) => {
          const cls = picked === null ? '' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'dim'
          return (
            <button key={o.id} className={`opt ${cls}`} onClick={() => choose(k)} disabled={picked !== null && k !== q.answer && k !== picked}>
              <kbd>{k + 1}</kbd>
              {dir === 'han-vi' ? <span>{meaning(o)}</span> : <span className="opt-han">{o.han}{picked !== null && <small>{o.pinyin}</small>}</span>}
            </button>
          )
        })}
      </div>

      {picked !== null && (
        <div className={`feedback ${picked === q.answer ? 'ok' : 'bad'}`}>
          <p>{picked === q.answer ? '✓ Chính xác!' : '✗ Chưa đúng'}</p>
          <p><b className="hanzi xs">{w.han}</b> {w.pinyin} — <Meaning word={w} /></p>
          <button onClick={next}>{i + 1 < qs.length ? 'Câu tiếp →' : 'Xem kết quả'} <kbd>Enter</kbd></button>
        </div>
      )}
    </div>
  )
}
