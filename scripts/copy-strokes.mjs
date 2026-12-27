// Chép dữ liệu nét viết (hanzi-writer-data, giấy phép Arphic) của ĐÚNG các chữ trong bộ từ vào public/strokes
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'

const words = JSON.parse(readFileSync('src/data/words.json', 'utf8'))
const chars = new Set(words.flatMap(w => [...w.han].filter(c => /\p{Script=Han}/u.test(c))))
mkdirSync('public/strokes', { recursive: true })
let missing = []
for (const c of chars) {
  const src = `node_modules/hanzi-writer-data/${c}.json`
  if (existsSync(src)) copyFileSync(src, `public/strokes/${c}.json`)
  else missing.push(c)
}
copyFileSync('node_modules/hanzi-writer-data/ARPHICPL.TXT', 'public/strokes/ARPHICPL.TXT')
console.log(`✓ ${chars.size - missing.length}/${chars.size} chữ có dữ liệu nét${missing.length ? ` · thiếu: ${missing.join('')}` : ''}`)
