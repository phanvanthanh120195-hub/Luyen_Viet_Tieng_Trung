/** Đọc chữ Hán bằng giọng tiếng Trung có sẵn trong máy (Web Speech API). Không có giọng zh thì nút loa ẩn đi. */
let zhVoice: SpeechSynthesisVoice | null = null

function pick() {
  const vs = speechSynthesis.getVoices()
  zhVoice = vs.find(v => /^zh[-_](CN|Hans)/i.test(v.lang)) ?? vs.find(v => v.lang.toLowerCase().startsWith('zh')) ?? null
}
if (typeof speechSynthesis !== 'undefined') {
  pick()
  speechSynthesis.addEventListener('voiceschanged', pick)
}

export const canSpeak = () => typeof speechSynthesis !== 'undefined'

export function speak(text: string) {
  if (!canSpeak()) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/[…\.]/g, ''))
  u.lang = 'zh-CN'
  if (zhVoice) u.voice = zhVoice
  u.rate = 0.85
  speechSynthesis.speak(u)
}
