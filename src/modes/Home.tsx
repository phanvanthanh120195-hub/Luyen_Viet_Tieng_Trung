import { useRef } from 'react'
import type { Mode } from '../App'
import { exportProgress, importProgress, stats } from '../lib/progress'

type Stats = ReturnType<typeof stats>

export default function Home({ stats: s, levels, go }: { stats: Stats; levels: number[]; go: (m: Mode) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const pct = s.total ? Math.round((s.learned / s.total) * 100) : 0

  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([exportProgress()], { type: 'application/json' }))
    a.download = `tien-do-hsk-${new Date().toLocaleDateString('sv')}.json`
    a.click()
  }
  async function upload(f: File) {
    try { importProgress(await f.text()); location.reload() } catch (e) { alert((e as Error).message) }
  }

  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">Đang học: {levels.map(l => `HSK${l}`).join(', ')}</p>
        <h1>{s.learned.toLocaleString('vi')} <small>/ {s.total.toLocaleString('vi')} từ đã thuộc</small></h1>
        <div className="bar"><span style={{ width: `${pct}%` }} /></div>
        <div className="chips">
          <span>🔥 {s.streak} ngày liên tiếp</span>
          <span>Hôm nay: {s.todayCount} lượt</span>
          <span>Đã gặp: {s.started}</span>
          {s.weak > 0 && <span className="warn">Hay sai: {s.weak}</span>}
        </div>
      </section>

      <div className="cards">
        <button className="mode-card" onClick={() => go('flash')}>
          <span className="big">卡</span>
          <b>Flashcard</b>
          <small>{s.due > 0 ? `${s.due} thẻ đến hạn ôn` : 'Học từ mới, lật thẻ xem nghĩa'}</small>
        </button>
        <button className="mode-card" onClick={() => go('type')}>
          <span className="big">打</span>
          <b>Gõ chữ Hán</b>
          <small>Bảng như Excel: đọc nghĩa, tự gõ chữ, Check True/False</small>
        </button>
        <button className="mode-card" onClick={() => go('sent')}>
          <span className="big">句</span>
          <b>Luyện câu</b>
          <small>Mỗi từ 2 câu mẫu: đọc tiếng Việt, gõ câu chữ Hán, Check True/False</small>
        </button>
        <button className="mode-card" onClick={() => go('write')}>
          <span className="big">写</span>
          <b>Luyện viết chữ Hán</b>
          <small>Xem thứ tự nét, tự viết, máy chấm từng nét</small>
        </button>
        <button className="mode-card" onClick={() => go('quiz')}>
          <span className="big">选</span>
          <b>Trắc nghiệm</b>
          <small>Chữ Hán → nghĩa tiếng Việt, chọn 1 trong 4</small>
        </button>
        <button className="mode-card" onClick={() => go('list')}>
          <span className="big">词</span>
          <b>Danh sách từ</b>
          <small>Tra cứu, sửa nghĩa nếu sách in sai</small>
        </button>
      </div>

      <section className="note">
        <p>Tiến độ lưu ngay trong trình duyệt này. Đổi máy hoặc xoá dữ liệu trình duyệt thì mất — nên tải bản sao lưu.</p>
        <div className="row">
          <button className="ghost" onClick={download}>⬇ Tải tiến độ</button>
          <button className="ghost" onClick={() => file.current?.click()}>⬆ Nạp tiến độ</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={e => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>
      </section>
    </div>
  )
}
