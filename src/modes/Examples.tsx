import { useSentences } from '../lib/sentences'
import { Speak } from './WordCard'

/** Câu chữ Hán, tô đỏ từ đang học (giống file Excel) */
export function Highlight({ zh, word }: { zh: string; word: string }) {
  const w = word.replace(/…/g, '')
  const at = w ? zh.indexOf(w) : -1
  if (at < 0) return <>{zh}</>
  return <>{zh.slice(0, at)}<mark className="hl">{w}</mark>{zh.slice(at + w.length)}</>
}

/** 2 câu ví dụ của 1 từ: chữ Hán · pinyin · dịch */
export default function Examples({ han, compact = false }: { han: string; compact?: boolean }) {
  const map = useSentences()
  const list = map?.[han]
  if (!list?.length) return null
  return (
    <ul className={`examples${compact ? ' compact' : ''}`} onClick={e => e.stopPropagation()}>
      {list.map(([zh, py, vi], k) => (
        <li key={k}>
          <span className="ex-zh"><Highlight zh={zh} word={han} /> <Speak text={zh} /></span>
          <span className="ex-py">{py}</span>
          <span className="ex-vi">{vi}</span>
        </li>
      ))}
    </ul>
  )
}
