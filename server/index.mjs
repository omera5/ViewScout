import { createServer } from 'node:http'
import { readFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { plan, validFocus } from './formats.mjs'
import { vault } from './vault.mjs'
import { createDb } from './db.mjs'
import { parseKeys, createYouTubeClient } from './youtube.mjs'
import { fetchTranscript } from './transcript.mjs'

const dir = fileURLToPath(new URL('../.userdata/', import.meta.url))
const { db, get, set, clean } = createDb(dir)

let keyError = ''
let initialKeys = parseKeys(process.env.YOUTUBE_API_KEY || '')
if (!initialKeys.length) {
  try {
    initialKeys = parseKeys(vault(dir).read())
  } catch {
    keyError = 'Windows kayıtlı anahtarı açamadı. API ayarlarından anahtarı tekrar kaydet.'
    console.warn(keyError)
  }
}

const ytClient = createYouTubeClient(initialKeys)
const { getKeys, setKeys, limit, yt, videos } = ytClient

let busy = false
const port = Number(process.env.PORT || 8766)
const host = '127.0.0.1:' + port
const origin = 'http://' + host
const day = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Los_Angeles' })
const usage = () => (get('day') === day() ? get('used', 0) : 0)

const plans = ['28', '24', '20', '27', '15', '17', '26', '2', '22', '19', '23', '25']
const markets = { tr: 'TR', en: 'US', es: 'MX', de: 'DE', fr: 'FR', pt: 'BR', ko: 'KR', ja: 'JP', it: 'IT', nl: 'NL', id: 'ID', pl: 'PL' }
const languages = Object.keys(markets)
const defaults = { q: '', cat: '', lang: '', days: 30, auto: initialKeys.length > 0 }

const config = () => {
  const c = get('cfg', defaults)
  return {
    ...c,
    focus: validFocus(c.focus) ? c.focus : 'story',
    cat: plans.includes(c.cat) ? c.cat : '',
    lang: languages.includes(c.lang) ? c.lang : ''
  }
}

function check(b, err = 'Geçersiz istek') {
  if (!b) throw Error(err)
}

const validVideoId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(id)

async function scan() {
  check(getKeys().length > 0, 'Önce API anahtarını bağla.')
  check(!busy, 'Tarama sürüyor.')
  const n = usage()
  const lim = limit()
  check(n < lim, `Günlük ${lim} yerel arama hakkı kullanıldı.`)
  busy = true
  try {
    const c = config()
    const i = get('i', 0)
    const stepKey = 'step-' + c.focus
    const step = get(stepKey, 0)
    const { q, cat, lang, focus } = plan(c, i, plans, languages, step)
    const videoDuration = 'short'
    const p = {
      videoDuration,
      part: 'snippet',
      type: 'video',
      order: 'viewCount',
      maxResults: 50,
      publishedAfter: new Date(Date.now() - c.days * 86400000).toISOString()
    }
    if (cat) p.videoCategoryId = cat
    if (q) p.q = q
    p.relevanceLanguage = lang
    p.regionCode = markets[lang]

    const signature = JSON.stringify([q, cat, lang, c.days])
    const pageKey = 'pages-' + videoDuration
    const pages = get(pageKey, {})
    const now = Date.now()
    for (const k of Object.keys(pages)) {
      if (!pages[k] || pages[k].until <= now) delete pages[k]
    }
    const prev = pages[signature]
    if (prev && prev.until > now && prev.token) {
      p.pageToken = prev.token
      p.publishedAfter = prev.after
    }

    const result = await yt('search', p)
    set('day', day())
    set('used', n + 1)
    const matches = result.items || []
    if (result.nextPageToken) pages[signature] = { after: p.publishedAfter, token: result.nextPageToken, until: now + 86400000 }
    else delete pages[signature]
    set(pageKey, pages)

    const list = (await videos(matches.map(x => x.id.videoId).filter(Boolean))).filter(v => v.sec > 0 && v.sec <= 180)
    const ids = [...new Set(list.map(x => x.cid))]
    const channels = ids.length ? await yt('channels', { part: 'statistics,snippet,contentDetails', id: ids.join(',') }) : []
    const save = db.prepare('REPLACE INTO clips VALUES(?,?,?)')
    const lookup = db.prepare('SELECT data FROM clips WHERE id=?')
    const batch = Date.now()
    let count = 0
    let fresh = 0

    db.exec('BEGIN')
    try {
      for (const v of list) {
        const a = channels.find(x => x.id === v.cid)
        if (!a?.statistics) continue
        const bio = a.snippet.description || ''
        const storefront = /\b(?:our online store|shop our|we sell|we are a manufacturer|wholesale supplier|official store|order via whatsapp|sipariş için|toptan satış|online mağazamız|tienda oficial|loja oficial|boutique officielle)\b/iu.test(bio)
        Object.assign(v, {
          storefront,
          country: a.snippet.country,
          subs: a.statistics.hiddenSubscriberCount || a.statistics.subscriberCount == null ? null : +a.statistics.subscriberCount,
          created: a.snippet.publishedAt,
          total: a.statistics.videoCount,
          uploads: a.contentDetails.relatedPlaylists.uploads
        })
        const previous = lookup.get(v.id)
        const old = previous ? JSON.parse(previous.data) : null
        if (old?.filmSearch) v.filmSearch = true
        if (old?.script) {
          v.script = old.script
          v.scriptLang = old.scriptLang
          v.scriptV = old.scriptV
        }
        v.found = old ? old.found ?? 0 : batch
        if (!previous) fresh++
        save.run(v.id, batch, JSON.stringify(v))
        count++
      }
      if (!c.q) set(stepKey, step + 1)
      set('i', i + 1)
      set('last', { time: batch, count, fresh, q, cat, lang, focus })
      set('error', '')
      clean()
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  } catch (e) {
    set('error', e.message)
    throw e
  } finally {
    busy = false
  }
}

const interval = 900000
async function tick() {
  if (getKeys().length && config().auto && !busy && Date.now() - get('attempt', 0) >= interval && usage() < Math.max(1, limit() - 4)) {
    set('attempt', Date.now())
    try {
      await scan()
    } catch {}
  }
}
const timer = setInterval(tick, 15000)

function state() {
  clean()
  const keys = getKeys()
  return {
    ready: keys.length > 0,
    keyCount: keys.length,
    limit: limit(),
    keysMasked: keys.map((k, idx) => ({ idx, mask: '••••••••••••' + k.slice(-3) })),
    env: !!process.env.YOUTUBE_API_KEY,
    busy,
    cfg: config(),
    used: usage(),
    last: get('last'),
    error: keyError || get('error', ''),
    stars: get('stars', []),
    hidden: get('hidden', []),
    cachedRecent: db.prepare('SELECT cid FROM recent_cache').all().map(x => x.cid),
    rows: keys.length || keyError ? db.prepare('SELECT data FROM clips ORDER BY t DESC LIMIT 5000').all().map(x => JSON.parse(x.data)) : []
  }
}

const files = {
  '/': ['../web/index.html', 'text/html'],
  '/css/style.css': ['../web/css/style.css', 'text/css'],
  '/css/channel.css': ['../web/css/channel.css', 'text/css'],
  '/js/main.js': ['../web/js/main.js', 'text/javascript'],
  '/js/channel.js': ['../web/js/channel.js', 'text/javascript'],
  '/js/chart.umd.min.js': ['../web/js/chart.umd.min.js', 'text/javascript'],
  '/js/i18n.js': ['../web/js/i18n.js', 'text/javascript'],
  '/js/icons.js': ['../web/js/icons.js', 'text/javascript'],
  '/js/scoring.js': ['../web/js/scoring.js', 'text/javascript'],
  '/js/tooltip.js': ['../web/js/tooltip.js', 'text/javascript'],
  '/fonts/spacegrotesk.ttf': ['../web/fonts/spacegrotesk.ttf', 'font/ttf'],
  '/fonts/manrope.ttf': ['../web/fonts/manrope.ttf', 'font/ttf']
}

const dlJobs = new Map()
let listening = false
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' https://i.ytimg.com https://yt3.ggpht.com https://yt3.googleusercontent.com data:; frame-src https://www.youtube.com https://www.youtube-nocookie.com; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  )
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), fullscreen=(self "https://www.youtube.com" "https://www.youtube-nocookie.com")')

  try {
    check(req.headers.host === host)
    const path = (req.url || '/').split('?')[0]
    if (req.method === 'GET' && path === '/download-file') {
      const u = new URL(req.url, origin)
      const jobId = u.searchParams.get('job') || ''
      const job = dlJobs.get(jobId)
      check(job && job.done && !job.error && job.file && existsSync(job.file), 'Dosya bulunamadı.')
      const buf = readFileSync(job.file)
      try { rmSync(job.file, { force: true }) } catch {}
      dlJobs.delete(jobId)
      res.setHeader('Content-Type', 'video/mp4')
      res.setHeader('Content-Disposition', `attachment; filename="openscout-${job.id}.mp4"`)
      return res.end(buf)
    }
    if (req.method === 'GET' && Object.hasOwn(files, path)) {
      const [file, mime] = files[path]
      res.setHeader('Content-Type', mime + '; charset=utf-8')
      return res.end(readFileSync(new URL(file, import.meta.url)))
    }
    res.setHeader('Content-Type', 'application/json')
    check(req.method === 'POST' && req.headers.origin === origin && req.headers['content-type'] === 'application/json')
    let raw = ''
    for await (const chunk of req) {
      raw += chunk
      check(raw.length < 16384)
    }
    const b = JSON.parse(raw)
    switch (path) {
      case '/state':
        break
      case '/key': {
        const keys = [...getKeys()]
        if (b.action === 'copy') {
          check(!process.env.YOUTUBE_API_KEY, 'Anahtar şu anda kopyalanamıyor.')
          check(Number.isInteger(b.idx) && b.idx >= 0 && b.idx < keys.length, 'Geçersiz anahtar.')
          return res.end(JSON.stringify({ key: keys[b.idx] }))
        }
        check(!busy && !process.env.YOUTUBE_API_KEY, 'Anahtar şu anda değiştirilemiyor.')
        if (b.action === 'remove') {
          check(Number.isInteger(b.idx) && b.idx >= 0 && b.idx < keys.length, 'Geçersiz anahtar.')
          keys.splice(b.idx, 1)
          setKeys(keys)
          vault(dir).save(keys.join('\n'))
          keyError = ''
          set('error', '')
          if (!keys.length) set('cfg', { ...config(), auto: false })
          break
        }
        if (b.action === 'clear' || b.key === '') {
          setKeys([])
          vault(dir).save('')
          keyError = ''
          set('error', '')
          set('cfg', { ...config(), auto: false })
          break
        }
        check(typeof b.key === 'string' && /^[\w-]{20,150}$/.test(b.key), 'Anahtar biçimini kontrol et.')
        await yt('videoCategories', { part: 'snippet', regionCode: 'TR' }, b.key)
        if (b.action === 'add') {
          if (!keys.includes(b.key)) keys.push(b.key)
          setKeys(keys)
        } else {
          setKeys([b.key])
        }
        vault(dir).save(getKeys().join('\n'))
        keyError = ''
        set('error', '')
        set('cfg', { ...config(), auto: false })
        break
      }
      case '/config':
        check(
          typeof b.q === 'string' &&
            b.q.length <= 100 &&
            ['', ...plans].includes(b.cat) &&
            ['', ...languages].includes(b.lang) &&
            [1, 7, 30, 90, 365].includes(b.days)
        )
        set('cfg', {
          focus: validFocus(b.focus) ? b.focus : config().focus,
          q: b.q.trim(),
          cat: b.cat,
          lang: b.lang,
          days: b.days,
          auto: !!b.auto && getKeys().length > 0
        })
        break
      case '/scan':
        await scan()
        break
      case '/prefs':
        if (b.sync) {
          if (!get('stars', []).length && Array.isArray(b.stars))
            set('stars', [...new Set(b.stars.filter(validVideoId))].slice(0, 500))
          if (!get('hidden', []).length && Array.isArray(b.hidden))
            set('hidden', [...new Set(b.hidden.filter(validVideoId))].slice(0, 500))
        } else {
          check(b.kind === 'stars' || b.kind === 'hidden')
          check(validVideoId(b.id))
          const cur = new Set(get(b.kind, []))
          if (b.on) cur.add(b.id)
          else cur.delete(b.id)
          set(b.kind, [...cur].slice(0, 500))
        }
        break
      case '/video': {
        check(validVideoId(b.id))
        const row = db.prepare('SELECT t,data FROM clips WHERE id=?').get(b.id)
        const stored = row ? JSON.parse(row.data) : null
        if (stored && stored.desc !== undefined && Array.isArray(stored.tagList)) {
          return res.end(JSON.stringify({ desc: stored.desc, tagList: stored.tagList }))
        }
        if (getKeys().length) {
          const fresh = (await videos([b.id]))[0]
          if (fresh) {
            if (stored) {
              stored.desc = fresh.desc
              stored.tagList = fresh.tagList
              db.prepare('REPLACE INTO clips VALUES(?,?,?)').run(b.id, row.t, JSON.stringify(stored))
            }
            return res.end(JSON.stringify({ desc: fresh.desc, tagList: fresh.tagList }))
          }
        }
        return res.end(JSON.stringify({ desc: stored?.desc || '', tagList: stored?.tagList || [] }))
      }
      case '/transcript': {
        check(validVideoId(b.id))
        const row = db.prepare('SELECT t,data FROM clips WHERE id=?').get(b.id)
        const stored = row ? JSON.parse(row.data) : null
        if (stored?.script && stored.scriptV === 2) {
          return res.end(JSON.stringify({ script: stored.script, lang: stored.scriptLang || '' }))
        }
        const tr = await fetchTranscript(b.id, stored?.audio)
        if (stored && tr.script) {
          stored.script = tr.script
          stored.scriptLang = tr.lang
          stored.scriptV = 2
          db.prepare('REPLACE INTO clips VALUES(?,?,?)').run(b.id, row.t, JSON.stringify(stored))
        }
        return res.end(JSON.stringify(tr))
      }
      case '/recent': {
        check(validVideoId(b.id))
        const item = db.prepare('SELECT data FROM clips WHERE id=?').get(b.id)
        check(item && getKeys().length, 'Kayıt bulunamadı.')
        const clip = JSON.parse(item.data)
        if (!b.force && clip.cid) {
          const cached = db.prepare('SELECT data FROM recent_cache WHERE cid=?').get(clip.cid)
          if (cached) return res.end(cached.data)
        }
        const entries = await yt('playlistItems', { part: 'contentDetails', playlistId: clip.uploads, maxResults: 10 })
        const data = await videos(entries.map(e => e.contentDetails.videoId))
        const json = JSON.stringify(data)
        if (clip.cid) db.prepare('REPLACE INTO recent_cache VALUES(?,?,?)').run(clip.cid, Date.now(), json)
        return res.end(json)
      }
      case '/channel-deep': {
        check(typeof b.cid === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(b.cid), 'Invalid channel ID.')
        check(getKeys().length > 0, 'Connect an API key first.')
        const cacheKey = 'deep:' + b.cid
        if (!b.force) {
          const cached = db.prepare('SELECT data FROM recent_cache WHERE cid=?').get(cacheKey)
          if (cached) {
            const parsed = JSON.parse(cached.data)
            if (parsed?.channel && 'desc' in parsed.channel) return res.end(cached.data)
          }
        }
        const ch = (await yt('channels', { part: 'snippet,statistics,contentDetails', id: b.cid }))[0]
        check(ch?.contentDetails?.relatedPlaylists?.uploads, 'Channel not found.')
        const entries = await yt('playlistItems', { part: 'contentDetails', playlistId: ch.contentDetails.relatedPlaylists.uploads, maxResults: 50 })
        const ids = entries.map(e => e.contentDetails?.videoId).filter(Boolean)
        const list = ids.length ? await videos(ids) : []
        const payload = JSON.stringify({
          channel: {
            id: ch.id,
            title: ch.snippet?.title || '',
            desc: (ch.snippet?.description || '').trim().slice(0, 1200),
            avatar: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url || '',
            country: ch.snippet?.country || '',
            created: ch.snippet?.publishedAt || '',
            subs: ch.statistics?.hiddenSubscriberCount || ch.statistics?.subscriberCount == null ? null : +ch.statistics.subscriberCount,
            totalViews: ch.statistics?.viewCount != null ? +ch.statistics.viewCount : null,
            videoCount: ch.statistics?.videoCount != null ? +ch.statistics.videoCount : null
          },
          videos: list,
          fetchedAt: Date.now()
        })
        db.prepare('REPLACE INTO recent_cache VALUES(?,?,?)').run(cacheKey, Date.now(), payload)
        return res.end(payload)
      }
      case '/download-start': {
        check(validVideoId(b.id))
        const jobId = b.id + '-' + Date.now()
        const prefix = join(tmpdir(), 'openscout-' + jobId)
        const job = { id: b.id, pct: 4, stage: 0, done: false, error: '', file: prefix + '.mp4', proc: null }
        dlJobs.set(jobId, job)
        const proc = spawn(
          'yt-dlp',
          [
            '--newline', '--progress', '--no-mtime', '--no-part', '--no-cache-dir',
            '--concurrent-fragments', '8',
            '-f', 'b[ext=mp4]/bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b',
            '--merge-output-format', 'mp4',
            '--no-playlist', '--no-warnings',
            '--print', 'after_move:filepath',
            '-o', prefix + '.%(ext)s',
            'https://www.youtube.com/watch?v=' + b.id
          ],
          { windowsHide: true }
        )
        job.proc = proc
        const onOut = chunk => {
          const txt = String(chunk)
          for (const line of txt.split(/\r?\n/)) {
            if (line.includes('[download] Destination:')) job.stage = Math.min(2, job.stage + 1)
            if (line.includes('[Merger]') || line.includes('[Fixup')) {
              job.stage = 3
              job.pct = Math.max(job.pct, 88)
            }
            const m = line.match(/(\d+(?:\.\d+)?)%/)
            if (m) {
              const p = parseFloat(m[1])
              const mapped = job.stage <= 1 ? Math.round(10 + p * 0.52) : job.stage === 2 ? Math.round(62 + p * 0.24) : 90
              job.pct = Math.max(job.pct, Math.min(92, mapped))
            }
            const trimmed = line.trim()
            if (trimmed && existsSync(trimmed)) job.file = trimmed
          }
        }
        proc.stdout.on('data', onOut)
        proc.stderr.on('data', onOut)
        proc.on('error', err => {
          job.error = err?.code === 'ENOENT' ? 'yt-dlp bulunamadı.' : 'Video indirilemedi.'
          job.done = true
        })
        proc.on('close', code => {
          if (code === 0 && existsSync(job.file)) {
            job.pct = 100
          } else if (!job.error) {
            job.error = 'Video indirilemedi.'
          }
          job.done = true
        })
        return res.end(JSON.stringify({ jobId }))
      }
      case '/download-status': {
        const job = dlJobs.get(b.jobId)
        check(job, 'İndirme bulunamadı.')
        return res.end(JSON.stringify({ pct: job.pct, done: job.done, error: job.error }))
      }
      case '/download-cancel': {
        const job = dlJobs.get(b.jobId)
        if (job) {
          try { job.proc?.kill() } catch {}
          try { if (job.file) rmSync(job.file, { force: true }) } catch {}
          dlJobs.delete(b.jobId)
        }
        return res.end(JSON.stringify({ ok: true }))
      }
      default:
        throw Error('Adres bulunamadı.')
    }
    res.end(JSON.stringify(state()))
  } catch (e) {
    res.statusCode = 400
    res.end(JSON.stringify({ error: e.message }))
  }
})
  .on('error', e => {
    if (e.code === 'EADDRINUSE' && process.argv.includes('--open')) {
      fetch(origin + '/', { signal: AbortSignal.timeout(3000) })
        .then(r => r.text())
        .then(html => {
          if (!html.includes('OpenScout')) throw Error('Port başka uygulamada açık.')
          console.log('OpenScout is already running.', origin)
          open()
        })
        .catch(err => {
          console.error(err.message)
          process.exit(1)
        })
      return
    }
    console.error(e.message)
    process.exit(1)
  })
  .listen(port, '127.0.0.1', () => {
    listening = true
    console.log(origin)
    if (get('error', '')) set('attempt', 0)
    tick()
    if (process.argv.includes('--open')) open()
  })

function open() {
  if (!listening) clearInterval(timer)
  execFile('cmd.exe', ['/d', '/c', 'start', '', origin], e => {
    if (e) console.error('Tarayıcıda açın', origin)
  })
}
