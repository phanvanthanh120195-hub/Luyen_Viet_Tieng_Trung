import { useEffect, useMemo, useRef, useState } from 'react'
import HanziWriter from 'hanzi-writer'
import { isLearned, isWeak, recordAnswer } from '../lib/progress'
import { hanChars, meaning, shuffle, type Word } from '../lib/words'
import { LevelTag, Meaning, Speak } from './WordCard'

const SIZE = 280
type Source = 'all' | 'new' | 'weak'

/** Dữ liệu nét chỉ chép những chữ có trong bộ từ (scripts/copy-strokes.mjs) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const loader = (char: string, onLoad: (d: any) => void, onError: (e?: unknown) => void) => {
  fetch(`./strokes/${encodeURIComponent(char)}.json`).then(r => (r.ok ? r.json() : Promise.reject(r.status))).then(onLoad, onError)
}

export default function Writing({ pool, onDone }: { pool: Word[]; onDone: () => void }) {
  const [source, setSource] = useState<Source>('all')
  const [showPinyin, setShowPinyin] = useState(true)
  const list = useMemo(() => {
    const ws = pool.filter(w => hanChars(w.han).length > 0)
    const f = source === 'new' ? ws.filter(w => !isLearned(w.han)) : source === 'weak' ? ws.filter(w => isWeak(w.han)) : ws
    return shuffle(f)
  }, [pool, source])
  const [i, setI] = useState(0)
  const w = list[i]
  const chars = w ? hanChars(w.han) : []
  const [ci, setCi] = useState(0)                 // đang viết chữ thứ mấy
  const [mistakes, setMistakes] = useState(0)
  const [state, setState] = useState<'writing' | 'done' | 'nodata'>('writing')
  const box = useRef<HTMLDivElement>(null)
  const writer = useRef<HanziWriter | null>(null)

  // Tạo bảng viết cho chữ hiện tại
  useEffect(() => {
    if (!box.current || !chars[ci]) return
    box.current.innerHTML = ''
    const hw = HanziWriter.create(box.current, chars[ci]!, {
      width: SIZE, height: SIZE, padding: 16, showCharacter: false, showOutline: false,
      strokeColor: '#1f1a17', radicalColor: '#b3261e', outlineColor: '#e6ddd0', drawingColor: '#1f1a17',
      drawingWidth: 26, highlightColor: '#d98b2b', charDataLoader: loader,
      onLoadCharDataError: () => setState('nodata'),
    })
    writer.current = hw
    hw.quiz({
      showHintAfterMisses: 3,
      onMistake: () => setMistakes(m => m + 1),
      onComplete: () => {
        if (ci + 1 < chars.length) setTimeout(() => setCi(ci + 1), 450)
        else setState('done')
      },
    })
    return () => { hw.cancelQuiz() }
  }, [w?.id, ci])  // eslint-disable-line react-hooks/exhaustive-deps

  // Viết xong cả từ → ghi kết quả (sai quá 2 nét/chữ coi như chưa thuộc)
  useEffect(() => {
    if (state === 'done' && w) { recordAnswer(w.han, mistakes <= 2 * chars.length); onDone() }
  }, [state])  // eslint-disable-line react-hooks/exhaustive-deps

  function next() { setI(n => n + 1); setCi(0); setMistakes(0); setState('writing') }
  function redo() { setCi(0); setMistakes(0); setState('writing'); writer.current?.quiz() }
  function animate() {
    const hw = writer.current
    if (!hw) return
    hw.cancelQuiz()
    hw.showCharacter()
    hw.animateCharacter({ onComplete: () => { hw.hideCharacter(); hw.quiz({ showHintAfterMisses: 3, onMistake: () => setMistakes(m => m + 1), onComplete: () => (ci + 1 < chars.length ? setCi(ci + 1) : setState('done')) }) } })
  }
  function outline() { writer.current?.showOutline() }

  if (!w) {
    return (
      <div className="panel center">
        <h2>{list.length ? 'Đã viết hết danh sách!' : source === 'weak' ? 'Chưa có từ hay sai' : 'Không có từ'}</h2>
        <button onClick={() => { setSource('all'); setI(0) }}>Luyện tất cả</button>
      </div>
    )
  }

  return (
    <div className="write">
      <div className="toolbar">
        <div className="seg">
          <button className={source === 'all' ? 'on' : ''} onClick={() => { setSource('all'); setI(0); setCi(0) }}>Tất cả</button>
          <button className={source === 'new' ? 'on' : ''} onClick={() => { setSource('new'); setI(0); setCi(0) }}>Chưa thuộc</button>
          <button className={source === 'weak' ? 'on' : ''} onClick={() => { setSource('weak'); setI(0); setCi(0) }}>Hay sai</button>
        </div>
        <label className="check"><input type="checkbox" checked={showPinyin} onChange={e => setShowPinyin(e.target.checked)} /> Hiện pinyin</label>
      </div>

      <div className="prompt">
        <LevelTag level={w.level} />
        <p className="vi-big">{meaning(w)}</p>
        {showPinyin && <p className="pinyin">{w.pinyin} <Speak text={w.han} /></p>}
        <div className="slots" aria-label="Các chữ cần viết">
          {chars.map((c, k) => (
            <span key={k} className={k < ci || state === 'done' ? 'filled' : k === ci ? 'current' : ''}>{k < ci || state === 'done' ? c : ''}</span>
          ))}
        </div>
      </div>

      <div className="pad-wrap">
        <div ref={box} className="pad" style={{ width: SIZE, height: SIZE }} />
        {state === 'nodata' && <p className="warn">Chưa có dữ liệu nét cho chữ này.</p>}
      </div>

      {state === 'done' ? (
        <div className="result">
          <p className={mistakes <= 2 * chars.length ? 'ok' : 'bad'}>
            {mistakes === 0 ? 'Hoàn hảo! 完美' : `Xong — sai ${mistakes} nét`}
          </p>
          <p className="hanzi sm">{w.han}</p>
          <Meaning word={w} />
          <div className="row">
            <button className="ghost" onClick={redo}>Viết lại</button>
            <button onClick={next}>Từ tiếp theo →</button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button className="ghost" onClick={animate}>▶ Xem cách viết</button>
          <button className="ghost" onClick={outline}>Gợi ý nét mờ</button>
          <button className="ghost" onClick={next}>Bỏ qua</button>
        </div>
      )}
      <p className="sub">Viết lần lượt từng nét bằng chuột hoặc ngón tay. Sai 3 lần, nét đúng sẽ tự nhấp nháy gợi ý.</p>
    </div>
  )
}
