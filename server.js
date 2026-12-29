const path = require('path')
const express = require('express')
const QRCode = require('qrcode')
const config = require('./config')

const app = express()

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')))
// Hitungan limit disimpan di memori: reset tiap hari (WIB) dan saat server restart
const pemakaian = new Map()

function cekKey(req, res, next) {
  const key = String(req.query.apikey || req.get('x-api-key') || '')
  if (!Object.hasOwn(config.API_KEYS, key)) {
    return res.status(401).json({ status: false, message: 'API key salah' })
  }
  const user = config.API_KEYS[key]
  const hari = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  let data = pemakaian.get(key)
  if (!data || data.hari !== hari) data = { hari, total: 0 }
  if (data.total >= user.limit) {
    return res.status(429).json({ status: false, message: 'Limit harian habis' })
  }
  data.total++
  pemakaian.set(key, data)
  res.set('X-Sisa-Limit', String(user.limit - data.total))
  next()
}

const gagal = (res, kode, message) => res.status(kode).json({ status: false, message })

app.get('/api/ai', cekKey, async (req, res) => {
  const q = String(req.query.q || '').trim()
  if (!q || q.length > 2000) return gagal(res, 400, 'Isi q (maksimal 2000 karakter)')
  if (!config.GEMINI_API_KEY) return gagal(res, 500, 'GEMINI_API_KEY belum diisi')
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${config.MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: q }] }] }),
      signal: AbortSignal.timeout(60000)
    })
    const data = await r.json()
    if (!r.ok) throw new Error(data.error?.message || `HTTP ${r.status}`)
    const result = data.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('')
    if (!result) throw new Error('Jawaban kosong')
    res.json({ status: true, result })
  } catch (e) {
    console.error('AI:', e.message)
    gagal(res, 502, 'AI sedang bermasalah')
  }
})

app.get('/api/qrcode', cekKey, async (req, res) => {
  const text = String(req.query.text || '')
  if (!text || text.length > 1000) return gagal(res, 400, 'Isi text (maksimal 1000 karakter)')
  try {
    res.type('png').send(await QRCode.toBuffer(text, { width: 500 }))
  } catch (e) {
    gagal(res, 500, 'Gagal membuat QR')
  }
})

app.get('/api/gempa', cekKey, async (req, res) => {
  try {
    const r = await fetch('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json', { signal: AbortSignal.timeout(15000) })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const data = await r.json()
    res.json({ status: true, sumber: 'BMKG', result: data.Infogempa.gempa })
  } catch (e) {
    console.error('Gempa:', e.message)
    gagal(res, 502, 'Data BMKG tidak bisa diambil')
  }
})

app.listen(config.PORT, () => console.log(`Arzy API jalan di port ${config.PORT}`))

module.exports = app
