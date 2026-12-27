import { useEffect, useState } from 'react'
import { card, flashQueue, review } from '../lib/progress'
import { meaning, type Word } from '../lib/words'
import { LevelTag, Meaning, Speak } from './WordCard'
import Examples from './Examples'

type Dir = 'han' | 'vi'
const BOX_LABEL = ['Mới', '1 ngày', '3 ngày', '1 tuần', '2 tuần', '1 tháng']

export default function Flashcards({ pool, onReview }: { pool: Word[]; onReview: () => void }) {
  const [newLimit, setNewLimit] = useState(20)
  const [dir, setDir] = useState<Dir>('han')
  const [queue, setQueue] = useState<Word[]>(() => flashQueue(pool, 20))
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const [score, setScore] = useState({ ok: 0, bad: 0 })
  const [, force] = useState(0)

  const w = queue[i]
  function start(limit = newLimit) {
    setQueue(flashQueue(pool, limit)); setI(0); setFlip(false); setScore({ ok: 0, bad: 0 })
  }
  function answer(ok: boolean) {
    if (!w) return
    review(w.han, ok)
    onReview()
    setScore(s => ({ ok: s.ok + (ok ? 1 : 0), bad: s.bad + (ok ? 0 : 1) }))
    // Chưa nhớ → đưa lại cuối phiên để gặp lần nữa
    if (!ok) setQueue(q => [...q, w])
    setFlip(false)
    setI(n => n + 1)
  }

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlip(f => !f) }
      else if (flip && (e.key === '1' || e.key === 'ArrowLeft')) answer(false)
      else if (flip && (e.key === '2' || e.key === 'ArrowRight')) answer(true)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  if (!w) {
    return (
      <div className="panel center">
        <div className="done-mark">好</div>
        <h2>{queue.length ? 'Xong phiên học!' : 'Chưa có thẻ nào đến hạn'}</h2>
        {queue.length > 0 && <p>Nhớ {score.ok} · chưa nhớ {score.bad}</p>}
        <div className="row">
          <button onClick={() => start(newLimit)}>Học tiếp {newLimit} từ mới</button>
          <button className="ghost" onClick={() => { setNewLimit(50); start(50) }}>50 từ mới</button>
        </div>
      </div>
    )
  }

  const c = card(w.han)
  return (
    <div className="flash">
      <div className="toolbar">
        <span className="progress-text">{i + 1} / {queue.length}</span>
        <div className="seg">
          <button className={dir === 'han' ? 'on' : ''} onClick={() => { setDir('han'); setFlip(false) }}>Hán → Việt</button>
          <button className={dir === 'vi' ? 'on' : ''} onClick={() => { setDir('vi'); setFlip(false) }}>Việt → Hán</button>
        </div>
        <span className="box-tag">{c ? `Hộp ${c.box} · ôn sau ${BOX_LABEL[c.box]}` : 'Từ mới'}</span>
      </div>

      <div
        className={`fcard ${flip ? 'flipped' : ''}`} role="button" tabIndex={0} onClick={() => setFlip(f => !f)}
        aria-label={flip ? 'Mặt sau của thẻ' : 'Lật thẻ'}
      >
        <div className="face front">
          <LevelTag level={w.level} />
          {dir === 'han'
            ? <span className="hanzi">{w.han}</span>
            : <span className="vi-big">{meaning(w)}</span>}
          <span className="hint">Chạm hoặc bấm Space để lật</span>
        </div>
        <div className="face back">
          <LevelTag level={w.level} />
          <span className="hanzi sm">{w.han}</span>
          <span className="pinyin">{w.pinyin} <Speak text={w.han} /></span>
          <Meaning word={w} onChange={() => force(x => x + 1)} />
          {w.en && <span className="en">{w.en}</span>}
          <Examples han={w.han} compact />
        </div>
      </div>

      <div className="answer-row">
        <button className="bad" disabled={!flip} onClick={() => answer(false)}>✗ Chưa nhớ <kbd>1</kbd></button>
        <button className="good" disabled={!flip} onClick={() => answer(true)}>✓ Nhớ rồi <kbd>2</kbd></button>
      </div>
    </div>
  )
}
