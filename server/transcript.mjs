const baseLang = l => String(l || '').toLowerCase().split('-')[0]

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
}

function extractCaptionTracks(html) {
  const idx = html.indexOf('"captionTracks":[')
  if (idx < 0) return []
  const start = idx + 16
  let depth = 0
  for (let i = start; i < html.length; i++) {
    if (html[i] === '[') depth++
    else if (html[i] === ']' && --depth === 0) {
      try {
        return JSON.parse(html.slice(start, i + 1))
      } catch {
        return []
      }
    }
  }
  return []
}

function parseTimedText(raw) {
  const s = raw.trim()
  if (!s) return ''
  const clean = t => decodeEntities(t).replace(/\u200b/g, '').replace(/\s+/g, ' ').trim()
  if (s.startsWith('{')) {
    try {
      const j = JSON.parse(s)
      return clean((j.events || []).flatMap(ev => (ev.segs || []).map(seg => seg.utf8 || '')).join(' '))
    } catch {}
  }
  const pTags = [...s.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1].replace(/<[^>]+>/g, ' '))
  if (pTags.length) {
    const out = clean(pTags.join(' '))
    if (out) return out
  }
  const tTags = [...s.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map(m => m[1].replace(/<[^>]+>/g, ' '))
  return clean(tTags.join(' '))
}

async function tryTracks(tracks, ua, preferredLang) {
  if (!tracks?.length) return null
  const filtered = tracks.filter(t => baseLang(t.languageCode) !== 'ar')
  const list = filtered.length ? filtered : tracks
  const origLang = baseLang(preferredLang) || baseLang(list.find(t => t.kind === 'asr')?.languageCode)
  const rank = t => {
    const l = baseLang(t.languageCode)
    const asr = t.kind === 'asr'
    if (origLang && l === origLang) return asr ? 1 : 0
    if (l === 'en') return asr ? 3 : 2
    return asr ? 4 : 5
  }
  const ordered = [...list].sort((a, b) => rank(a) - rank(b))
  for (const track of ordered) {
    if (!track?.baseUrl) continue
    const base = track.baseUrl.replace(/([?&])fmt=[^&]*&?/, '$1').replace(/[?&]$/, '')
    const sep = base.includes('?') ? '&' : '?'
    for (const url of [base + sep + 'fmt=json3', base + sep + 'fmt=srv3', base]) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(10000) })
        if (!r.ok) continue
        const text = parseTimedText(await r.text())
        if (text) return { script: text, lang: baseLang(track.languageCode) }
      } catch {}
    }
  }
  return null
}

export async function fetchTranscript(videoId, preferredLang) {
  const desktopUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  const clients = [
    [{ clientName: 'ANDROID', clientVersion: '20.10.38', hl: 'en' }, 'com.google.android.youtube/20.10.38 (Linux; U; Android 14)'],
    [{ clientName: 'IOS', clientVersion: '20.10.4', hl: 'en' }, 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X)'],
    [{ clientName: 'WEB_EMBEDDED_PLAYER', clientVersion: '1.20250101.01.00', hl: 'en' }, desktopUa]
  ]
  for (const [client, ua] of clients) {
    try {
      const r = await fetch('https://www.youtube.com/youtubei/v1/player', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': ua, Referer: 'https://www.youtube.com/' },
        body: JSON.stringify({ context: { client }, videoId }),
        signal: AbortSignal.timeout(10000)
      })
      if (r.ok) {
        const d = await r.json()
        const res = await tryTracks(d?.captions?.playerCaptionsTracklistRenderer?.captionTracks, ua, preferredLang)
        if (res) return res
      }
    } catch {}
  }
  try {
    const html = await (
      await fetch('https://www.youtube.com/watch?v=' + encodeURIComponent(videoId), {
        headers: { 'User-Agent': desktopUa, Cookie: 'CONSENT=YES+cb' },
        signal: AbortSignal.timeout(10000)
      })
    ).text()
    const res = await tryTracks(extractCaptionTracks(html), desktopUa, preferredLang)
    if (res) return res
  } catch {}
  return { script: '', lang: '' }
}
