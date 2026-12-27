import { useState } from 'react'
import { canSpeak, speak } from '../lib/speak'
import { isEdited, meaning, saveMeaning, type Word } from '../lib/words'

/** Nút loa đọc chữ Hán */
export function Speak({ text }: { text: string }) {
  if (!canSpeak()) return null
  return <button className="icon-btn" onClick={e => { e.stopPropagation(); speak(text) }} aria-label={`Đọc ${text}`} title="Nghe phát âm">🔊</button>
}

export const LevelTag = ({ level }: { level: number }) => <span className={`lv lv${level}`}>HSK{level}</span>

/** Nghĩa tiếng Việt + nút sửa (nghĩa lấy bằng OCR nên có thể sai — sửa thì lưu trong máy) */
export function Meaning({ word, onChange }: { word: Word; onChange?: () => void }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(meaning(word))
  if (editing) {
    return (
      <form className="edit" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); saveMeaning(word, text); setEditing(false); onChange?.() }}>
        <input value={text} onChange={e => setText(e.target.value)} autoFocus aria-label="Nghĩa tiếng Việt" />
        <button type="submit">Lưu</button>
        <button type="button" className="ghost" onClick={() => { setText(meaning(word)); setEditing(false) }}>Huỷ</button>
      </form>
    )
  }
  return (
    <span className="meaning">
      {meaning(word)}
      {isEdited(word) && <span className="edited" title={`Nghĩa trong sách: ${word.vi}`}>đã sửa</span>}
      <button className="icon-btn sm" onClick={e => { e.stopPropagation(); setText(meaning(word)); setEditing(true) }} aria-label="Sửa nghĩa" title="Sửa nghĩa (nếu đọc sai từ sách)">✎</button>
    </span>
  )
}
