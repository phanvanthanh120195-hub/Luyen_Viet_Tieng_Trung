import { useEffect, useMemo, useState } from 'react'
import { LEVELS, byLevels, WORDS } from './lib/words'
import { stats } from './lib/progress'
import Flashcards from './modes/Flashcards'
import Writing from './modes/Writing'
import Quiz from './modes/Quiz'
import WordList from './modes/WordList'
import Home from './modes/Home'
import Typing from './modes/Typing'
import Sentences from './modes/Sentences'

export type Mode = 'home' | 'flash' | 'type' | 'sent' | 'write' | 'quiz' | 'list'
const TABS: { id: Mode; label: string; icon: string }[] = [
  { id: 'home', label: 'Tổng quan', icon: '首' },
  { id: 'flash', label: 'Flashcard', icon: '卡' },
  { id: 'type', label: 'Gõ chữ', icon: '打' },
  { id: 'sent', label: 'Luyện câu', icon: '句' },
  { id: 'write', label: 'Luyện viết', icon: '写' },
  { id: 'quiz', label: 'Trắc nghiệm', icon: '选' },
  { id: 'list', label: 'Từ vựng', icon: '词' },
]

const LV_KEY = 'hsk.levels'

export default function App() {
  const [mode, setMode] = useState<Mode>(() => (location.hash.slice(1) as Mode) || 'home')
  const [levels, setLevels] = useState<number[]>(() => JSON.parse(localStorage.getItem(LV_KEY) ?? '[1]'))
  const [tick, setTick] = useState(0)            // tăng sau mỗi lần học → tổng quan cập nhật

  useEffect(() => { location.hash = mode === 'home' ? '' : mode }, [mode])
  useEffect(() => { localStorage.setItem(LV_KEY, JSON.stringify(levels)) }, [levels])
  useEffect(() => {
    const on = () => setMode((location.hash.slice(1) as Mode) || 'home')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const pool = useMemo(() => byLevels(levels), [levels])
  const s = useMemo(() => stats(pool), [pool, tick, mode])
  const toggle = (lv: number) => setLevels(l => (l.includes(lv) ? (l.length > 1 ? l.filter(x => x !== lv) : l) : [...l, lv].sort()))
  const done = () => setTick(t => t + 1)

  return (
    <div className="app">
      <header className="top">
        <button className="brand" onClick={() => setMode('home')}><span className="seal">汉</span><span><b>5000 từ HSK</b><small>luyện mỗi ngày</small></span></button>
        <div className="levels" role="group" aria-label="Chọn cấp HSK">
          {LEVELS.map(lv => (
            <button key={lv} className={levels.includes(lv) ? 'on' : ''} onClick={() => toggle(lv)} aria-pressed={levels.includes(lv)}>
              HSK{lv}
            </button>
          ))}
        </div>
      </header>

      <main className="main">
        {mode === 'home' && <Home stats={s} levels={levels} go={setMode} />}
        {mode === 'flash' && <Flashcards key={levels.join()} pool={pool} onReview={done} />}
        {mode === 'type' && <Typing key={levels.join()} pool={pool} onDone={done} />}
        {mode === 'sent' && <Sentences key={levels.join()} pool={pool} onDone={done} />}
        {mode === 'write' && <Writing key={levels.join()} pool={pool} onDone={done} />}
        {mode === 'quiz' && <Quiz key={levels.join()} pool={pool} all={WORDS} onDone={done} />}
        {mode === 'list' && <WordList pool={pool} />}
      </main>

      <nav className="tabs">
        {TABS.map(t => (
          <button key={t.id} className={mode === t.id ? 'on' : ''} onClick={() => setMode(t.id)} aria-current={mode === t.id ? 'page' : undefined}>
            <span className="ti">{t.icon}</span>{t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
