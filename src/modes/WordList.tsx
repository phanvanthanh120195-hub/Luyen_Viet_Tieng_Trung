import { useMemo, useState } from 'react'
import { card, isWeak } from '../lib/progress'
import { meaning, type Word } from '../lib/words'
import { LevelTag, Meaning, Speak } from './WordCard'
import Examples from './Examples'

/** "nǐhǎo" → "nihao" để gõ pinyin không dấu vẫn tìm được */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
const PAGE = 60

export default function WordList({ pool }: { pool: Word[] }) {
  const [q, setQ] = useState('')
  const [onlyCheck, setOnlyCheck] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<string | null>(null)
  const list = useMemo(() => {
    const s = plain(q.trim())
    return pool.filter(w => (!onlyCheck || w.check) && (!s || w.han.includes(q.trim()) || plain(w.pinyin).replace(/\s/g, '').includes(s.replace(/\s/g, '')) || plain(meaning(w)).includes(s)))
  }, [pool, q, onlyCheck])
  const checkCount = pool.filter(w => w.check).length

  return (
    <div className="panel list">
      <div className="toolbar">
        <input className="search" value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE) }} placeholder="Tìm chữ Hán, pinyin (không dấu cũng được) hoặc nghĩa…" aria-label="Tìm từ" />
        {checkCount > 0 && (
          <label className="check" title="Nghĩa đọc bằng máy từ bản scan, có thể sai — kiểm tra & sửa">
            <input type="checkbox" checked={onlyCheck} onChange={e => setOnlyCheck(e.target.checked)} /> Cần xem lại ({checkCount})
          </label>
        )}
      </div>
      <p className="sub">{list.length.toLocaleString('vi')} từ</p>
      <ul className="words">
        {list.slice(0, limit).map(w => {
          const c = card(w.han)
          return (
            <li key={w.id}>
              <span className="w-han">{w.han}</span>
              <span className="w-main">
                <span className="pinyin">{w.pinyin} <Speak text={w.han} /></span>
                <Meaning word={w} />
                {open === w.han
                  ? <Examples han={w.han} compact />
                  : <button className="link-btn" onClick={() => setOpen(w.han)}>Xem câu ví dụ</button>}
              </span>
              <span className="w-side">
                <LevelTag level={w.level} />
                {c && c.box >= 3 && <span className="tag ok">Đã thuộc</span>}
                {isWeak(w.han) && <span className="tag bad">Hay sai</span>}
                <span className={`tag${w.check ? ' bad' : ''}`} title={`Trang ${w.page} trong PDF${w.en ? ` · tiếng Anh: ${w.en}` : ''}`}>{w.check ? 'Kiểm tra · ' : ''}tr.{w.page}</span>
              </span>
            </li>
          )
        })}
      </ul>
      {list.length > limit && <button className="ghost block" onClick={() => setLimit(l => l + PAGE * 2)}>Xem thêm</button>}
    </div>
  )
}
