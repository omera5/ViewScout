import { getLang, t } from './i18n.js'
import { esc, icon } from './icons.js'
import { scoreOf, scoreColor, hitTier, velocityOf, likeRateOf } from './scoring.js'

const $ = id => document.getElementById(id)
const locale = () => (getLang() === 'tr' ? 'tr-TR' : 'en-US')
const chTip = (en, tr) => (getLang() === 'tr' ? tr : en)
const compact = n => (n == null ? '-' : new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n))
const num = n => (n == null ? '-' : Number(n).toLocaleString(locale()))
const dateStr = s => new Date(s).toLocaleDateString(locale())
const shortDate = s => new Date(s).toLocaleDateString(locale(), { month: 'short', day: 'numeric' })
const shortMonth = ym => {
  const [y, m] = ym.split('-')
  return new Date(+y, +m - 1, 1).toLocaleDateString(locale(), { month: 'short', year: '2-digit' })
}
const time = n => [...(n >= 3600 ? [Math.floor(n / 3600)] : []), Math.floor(n / 60) % 60, n % 60].map((x, i) => (i ? String(x).padStart(2, '0') : x)).join(':')

let activeCid = ''
let state = null
let sortBy = 'score'
let hitOnly = false
let selectedMonth = null
let selectedTier = null
let tlRange = 'uploads'
let selectVideoCb = null
let stateChangeCb = null
let loadedCb = null
let tlChart = null
let moChart = null

const lightTooltip = {
  backgroundColor: 'rgba(255,255,255,0.98)',
  titleColor: '#131C2E',
  bodyColor: '#475569',
  borderColor: '#DCE7F8',
  borderWidth: 1,
  padding: 10,
  cornerRadius: 10,
  displayColors: false
}

async function fetchDeep(cid, force = false) {
  if (!cid) return
  activeCid = cid
  $('chState').hidden = false
  $('chState').textContent = t('loading')
  $('chContent').hidden = true
  try {
    const r = await fetch('/channel-deep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cid, force })
    })
    const data = await r.json()
    if (!r.ok) throw Error(data.error || 'Failed to load channel.')
    if (activeCid !== cid) return
    state = data
    renderPage()
    loadedCb?.(state)
  } catch (e) {
    if (activeCid === cid) $('chState').textContent = e.message
  }
}

function renderTimeline(videos, subs, avgViews, created) {
  const canvas = $('chartTimeline')
  if (!canvas || !window.Chart) return
  if (tlChart) { tlChart.destroy(); tlChart = null }
  const sorted = [...videos].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  if (!sorted.length) return

  const firstVidMs = Date.parse(sorted[0].date)
  const lastVidMs = Date.parse(sorted[sorted.length - 1].date)
  const createdMs = created ? Date.parse(created) : NaN
  const useCreated = tlRange === 'all' && Number.isFinite(createdMs) && createdMs < firstVidMs
  const rawMin = useCreated ? createdMs : firstVidMs
  const rawMax = Math.max(lastVidMs, tlRange === 'all' ? Date.now() : lastVidMs)
  const span = Math.max(86400000, rawMax - rawMin)
  const minX = useCreated ? rawMin : rawMin - span * 0.02
  const maxX = rawMax + span * 0.02

  const peak = sorted.reduce((b, v) => ((v.views || 0) > (b?.views || -1) ? v : b), null)
  if (peak && $('tlInsight')) {
    const mult = avgViews > 0 ? (peak.views / avgViews).toFixed(1) : '1.0'
    $('tlInsight').textContent = t('chPeakLine', { d: shortDate(peak.date), v: compact(peak.views), m: mult })
  }

  const ctx = canvas.getContext('2d')
  const grad = ctx.createLinearGradient(0, 0, 0, 230)
  grad.addColorStop(0, 'rgba(35, 115, 244, 0.22)')
  grad.addColorStop(1, 'rgba(35, 115, 244, 0.01)')

  const pointColors = sorted.map(v => {
    const tier = hitTier(v, subs)
    return tier === 'HIT+' ? '#16A34A' : tier === 'HIT' ? '#EAB308' : '#2373F4'
  })
  const pointRadii = sorted.map(v => (hitTier(v, subs) ? 5 : 3.2))

  const datasets = [
    {
      label: 'Views',
      data: sorted.map(v => ({ x: Date.parse(v.date), y: v.views || 0 })),
      borderColor: '#2373F4',
      borderWidth: 2.2,
      backgroundColor: grad,
      fill: true,
      cubicInterpolationMode: 'monotone',
      tension: 0.2,
      pointBackgroundColor: pointColors,
      pointBorderColor: '#fff',
      pointBorderWidth: 1.6,
      pointRadius: pointRadii,
      pointHitRadius: 24,
      pointHoverRadius: 7
    },
    {
      label: 'Avg',
      data: [{ x: minX, y: avgViews }, { x: maxX, y: avgViews }],
      borderColor: '#94A3B8',
      borderWidth: 1.3,
      borderDash: [6, 4],
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false
    }
  ]

  if (useCreated) {
    datasets.push({
      label: 'Created',
      data: [{ x: createdMs, y: 0 }],
      pointStyle: 'rectRot',
      pointRadius: 5,
      pointHoverRadius: 6,
      pointBackgroundColor: '#64748B',
      pointBorderColor: '#fff',
      pointBorderWidth: 1.5,
      showLine: false
    })
  }

  const fmtTick = val => {
    const d = new Date(val)
    return span < 120 * 86400000
      ? d.toLocaleDateString(locale(), { month: 'short', day: 'numeric' })
      : d.toLocaleDateString(locale(), { month: 'short', year: '2-digit' })
  }

  tlChart = new window.Chart(ctx, {
    type: 'line',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'nearest', axis: 'x', intersect: false },
      onHover: (e, els) => { if (e.native?.target) e.native.target.style.cursor = els.some(el => el.datasetIndex === 0) ? 'pointer' : 'default' },
      onClick: (_, els) => {
        const hit = els.find(el => el.datasetIndex === 0)
        if (!hit || !selectVideoCb || !state) return
        const v = sorted[hit.index]
        if (v) selectVideoCb({ ...v, subs: state.channel.subs, ch: state.channel.title, cid: state.channel.id })
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...lightTooltip,
          position: 'nearest',
          filter: item => item.datasetIndex === 0,
          callbacks: {
            title: items => {
              const v = items[0] && sorted[items[0].dataIndex]
              return v ? `${dateStr(v.date)} · ${v.title.slice(0, 48)}` : ''
            },
            label: item => {
              const v = sorted[item.dataIndex]
              if (!v) return ''
              const sc = scoreOf({ ...v, subs })
              const tier = hitTier(v, subs)
              return `${num(v.views)} ${t('views')} · ${num(v.likes)} ${t('likes')} · %${sc ?? 0}${tier ? ' (' + tier + ')' : ''}`
            }
          }
        }
      },
      scales: {
        x: {
          type: 'linear',
          min: minX,
          max: maxX,
          grid: { display: false },
          border: { display: false },
          ticks: { color: '#94A3B8', font: { size: 11 }, maxTicksLimit: 7, callback: fmtTick }
        },
        y: { beginAtZero: true, grid: { color: '#EEF2F7' }, border: { display: false }, ticks: { color: '#94A3B8', font: { size: 11 }, maxTicksLimit: 5, callback: v => compact(v) } }
      }
    }
  })
}

function renderMonthly(videos) {
  const canvas = $('chartMonthly')
  if (!canvas || !window.Chart) return
  if (moChart) { moChart.destroy(); moChart = null }
  const byMonth = new Map()
  for (const v of videos) {
    const m = String(v.date || '').slice(0, 7)
    if (!m) continue
    const cur = byMonth.get(m) || { views: 0, count: 0 }
    cur.views += v.views || 0
    cur.count++
    byMonth.set(m, cur)
  }
  const entries = [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  if (!entries.length) return
  const maxV = Math.max(1, ...entries.map(e => e[1].views))
  const peakEntry = entries.reduce((b, e) => (e[1].views > b[1].views ? e : b), entries[0])
  if ($('moInsight')) $('moInsight').textContent = t('chBestMonth', { mo: shortMonth(peakEntry[0]), v: compact(peakEntry[1].views) })

  moChart = new window.Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: entries.map(([m]) => shortMonth(m)),
      datasets: [{
        data: entries.map(([, d]) => d.views),
        backgroundColor: entries.map(([m, d]) => {
          const base = d.views === maxV ? '#16A34A' : '#2373F4'
          if (!selectedMonth || selectedMonth === m) return base
          return d.views === maxV ? 'rgba(22,163,74,0.28)' : 'rgba(35,115,244,0.28)'
        }),
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 32
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onHover: (e, els) => { if (e.native?.target) e.native.target.style.cursor = els.length ? 'pointer' : 'default' },
      onClick: (_, els) => {
        if (!els.length) return
        const m = entries[els[0].index][0]
        selectedMonth = selectedMonth === m ? null : m
        renderMonthly(state.videos)
        renderGrid()
        $('chGrid')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          ...lightTooltip,
          position: 'nearest',
          callbacks: {
            label: item => {
              const d = entries[item.dataIndex][1]
              return `${num(d.views)} ${t('views')} · ${d.count} videos`
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { color: '#94A3B8', font: { size: 11 } } },
        y: { beginAtZero: true, grid: { color: '#EEF2F7' }, border: { display: false }, ticks: { color: '#94A3B8', font: { size: 11 }, maxTicksLimit: 4, callback: v => compact(v) } }
      }
    }
  })
}

function renderDistribution(videos, subs) {
  const total = videos.length || 1
  const groups = { 'HIT+': [], HIT: [], Normal: [] }
  for (const v of videos) {
    const tier = hitTier(v, subs) || 'Normal'
    groups[tier].push(v)
  }
  const meta = [
    { key: 'HIT+', label: t('chTierPlus'), color: '#16A34A' },
    { key: 'HIT', label: t('chTierHit'), color: '#FACC15' },
    { key: 'Normal', label: t('chNormal'), color: '#94A3B8' }
  ]
  const barHtml = meta.map(m => {
    const pct = (groups[m.key].length / total) * 100
    return pct > 0 ? `<div class="dist-seg" style="width:${pct.toFixed(1)}%;background:${m.color}" title="${m.label}: ${groups[m.key].length}"></div>` : ''
  }).join('')
  const rowsHtml = meta.map(m => {
    const arr = groups[m.key]
    const pct = Math.round((arr.length / total) * 100)
    const avg = arr.length ? Math.round(arr.reduce((s, v) => s + (v.views || 0), 0) / arr.length) : 0
    const active = selectedTier === m.key ? ' active' : ''
    const tip = m.key === 'HIT+'
      ? chTip('Click to filter viral HIT+ videos', 'Viral HIT+ videoları filtrelemek için tıkla')
      : m.key === 'HIT'
        ? chTip('Click to filter strong HIT videos', 'Güçlü HIT videoları filtrelemek için tıkla')
        : chTip('Click to filter Normal videos', 'Normal videoları filtrelemek için tıkla')
    return `<button type="button" class="dist-row${active}" data-tier="${m.key}" data-tip="${esc(tip)}">
      <div class="dist-left"><span class="dist-dot" style="background:${m.color}"></span><span>${m.label}</span></div>
      <div class="dist-right"><span><b>${arr.length}</b> (${pct}%)</span><span>· avg <b>${compact(avg)}</b></span></div>
    </button>`
  }).join('')
  return `<div class="dist-bar">${barHtml}</div><div class="dist-rows">${rowsHtml}</div>`
}

function renderActiveFilters() {
  const el = $('chActiveFilters')
  if (!el) return
  const chips = []
  if (selectedMonth) chips.push(`<button type="button" class="ch-filter-chip" data-clear="month">${esc(shortMonth(selectedMonth))} ×</button>`)
  if (selectedTier) chips.push(`<button type="button" class="ch-filter-chip" data-clear="tier">${esc(selectedTier)} ×</button>`)
  el.hidden = chips.length === 0
  el.innerHTML = chips.join('')
}

function renderGrid() {
  renderActiveFilters()
  const { channel, videos } = state
  const subs = channel.subs
  let list = videos.map(v => ({ ...v, subs, ch: channel.title, cid: channel.id }))
  if (hitOnly) list = list.filter(v => hitTier(v, subs) !== '')
  if (selectedMonth) list = list.filter(v => String(v.date || '').slice(0, 7) === selectedMonth)
  if (selectedTier) list = list.filter(v => (hitTier(v, subs) || 'Normal') === selectedTier)

  list.sort((a, b) => {
    if (sortBy === 'score') return (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1)
    if (sortBy === 'views') return (b.views || 0) - (a.views || 0)
    if (sortBy === 'likes') return (b.likes || 0) - (a.likes || 0)
    return Date.parse(b.date) - Date.parse(a.date)
  })

  $('chGrid').innerHTML = list.map(v => {
    const sc = scoreOf(v), col = sc != null ? scoreColor(sc) : null, tier = hitTier(v, subs)
    const lr = likeRateOf(v), vel = Math.round(velocityOf(v))
    const tip = `${tier || 'Normal'} · %${sc ?? 0}\n${num(v.views)} ${t('views')} · ${num(v.likes)} ${t('likes')}${lr != null ? ' (%' + (lr * 100).toFixed(1) + ')' : ''}\n${compact(vel)}${t('perDay')}`
    return `<button type="button" class="ch-v-card" data-ch-vid="${esc(v.id)}" data-tip="${esc(tip)}">
      <div class="media">
        <img loading="lazy" src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg" alt="">
        <span class="runtime">${time(v.sec)}</span>
        ${col ? `<span class="ratio" style="background:${col.bg};color:${col.fg}">%${sc}</span>` : ''}
        <div class="media-stats">
          <span class="views">${icon('eye')}${compact(v.views)}</span>
          <span class="likes">${icon('heart')}${compact(v.likes)}</span>
        </div>
      </div>
      <div class="ch-v-title">${esc(v.title)}</div>
      <div class="ch-v-meta">${dateStr(v.date)}${tier ? `<span class="hit-tag${tier === 'HIT+' ? ' plus' : ''}">${tier}</span>` : ''}</div>
    </button>`
  }).join('') || `<div class="ch-state">${esc(t('noMatch'))}</div>`
}

function renderPage() {
  const { channel, videos } = state
  $('chState').hidden = true
  $('chContent').hidden = false

  const totalV = videos.reduce((s, v) => s + (v.views || 0), 0)
  const avgV = videos.length ? Math.round(totalV / videos.length) : 0
  const sortedV = [...videos].map(v => v.views || 0).sort((a, b) => a - b)
  const medV = sortedV.length ? sortedV[Math.floor(sortedV.length / 2)] : 0
  const hits = videos.filter(v => hitTier(v, channel.subs) !== '').length
  const hitPct = videos.length ? Math.round((hits / videos.length) * 100) : 0
  const hsc = scoreColor(hitPct * 5)
  const peak = videos.reduce((best, v) => ((v.views || 0) > (best?.views || -1) ? v : best), null)
  const rates = videos.map(v => likeRateOf(v)).filter(x => x != null)
  const avgLikeNum = rates.length ? (rates.reduce((a, b) => a + b, 0) / rates.length) * 100 : null
  const avgLike = avgLikeNum != null ? avgLikeNum.toFixed(1) + '%' : '-'
  const dates = videos.map(v => Date.parse(v.date)).filter(Boolean).sort((a, b) => a - b)
  const cadenceDays = dates.length > 1 ? Math.max(1, Math.round((dates[dates.length - 1] - dates[0]) / 86400000 / (dates.length - 1))) : null
  const cadence = cadenceDays != null ? cadenceDays + 'd' : '-'

  const kpiTone = (val, goodMin, midMin) => (val >= goodMin ? 'good' : val >= midMin ? 'mid' : 'bad')
  const avgTone = kpiTone(avgV, 100000, 25000)
  const medTone = kpiTone(medV, 50000, 10000)
  const hitTone = kpiTone(hitPct, 50, 25)
  const peakTone = kpiTone(peak?.views || 0, 500000, 100000)
  const likeTone = avgLikeNum != null ? kpiTone(avgLikeNum, 4, 2) : ''
  const cadTone = cadenceDays != null ? (cadenceDays <= 3 ? 'good' : cadenceDays <= 7 ? 'mid' : 'bad') : ''

  $('chHero').innerHTML = `
    <div class="ch-hero-left">
      ${channel.avatar ? `<img class="ch-avatar" src="${esc(channel.avatar)}" alt="">` : ''}
      <div class="ch-hero-info">
        <h1 class="ch-hero-name">${esc(channel.title)}</h1>
        <div class="ch-hero-meta">
          <span>${compact(channel.subs)} ${esc(t('subs'))}</span>
          <span>· ${compact(channel.totalViews)} ${esc(t('views'))}</span>
          ${channel.country ? `<span>· ${esc(channel.country)}</span>` : ''}
          ${channel.created ? `<span>· ${esc(t('chJoined'))} ${esc(dateStr(channel.created))}</span>` : ''}
          <span>· ${videos.length} ${esc(t('chAnalyzed'))}</span>
        </div>
        ${channel.desc ? `<p class="ch-desc" id="chDesc">${esc(channel.desc)}</p>` : ''}
      </div>
    </div>
    <div class="ch-hero-right">
      <span class="hit-pill" style="background:${hsc.bg};color:${hsc.fg}" data-tip="${esc(chTip(`${hits} of ${videos.length} analyzed videos are HIT/HIT+`, `Analiz edilen ${videos.length} videodan ${hits} tanesi HIT/HIT+`))}">%${hitPct} hit</span>
      <button id="chRefresh" class="act-btn" type="button" data-tip="${esc(chTip('Refresh channel data from YouTube', 'Kanal verilerini YouTube\'dan yenile'))}">${icon('reset')}</button>
      <a class="act-btn primary" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/channel/${encodeURIComponent(channel.id)}" data-tip="${esc(chTip('Open channel on YouTube', 'Kanalı YouTube\'da aç'))}">${icon('external')}YouTube</a>
    </div>`

  if ($('chDesc')) $('chDesc').onclick = () => $('chDesc').classList.toggle('expanded')

  $('chKpis').innerHTML = `
    <div class="ch-kpi ${avgTone}" data-tip="${esc(chTip('Average views per analyzed video\nGreen ≥ 100K · Yellow ≥ 25K', 'Analiz edilen video başına ortalama izlenme\nYeşil ≥ 100B · Sarı ≥ 25B'))}"><span>${esc(t('avgV'))}</span><b>${compact(avgV)}</b><small>${num(avgV)}</small></div>
    <div class="ch-kpi ${medTone}" data-tip="${esc(chTip('Middle value (more accurate than avg if 1 video went mega-viral)\nGreen ≥ 50K · Yellow ≥ 10K', 'Ortanca izlenme (tek video patladıysa ortalamadan daha güvenilir)\nYeşil ≥ 50B · Sarı ≥ 10B'))}"><span>${esc(t('chMedian'))}</span><b>${compact(medV)}</b><small>${num(medV)}</small></div>
    <div class="ch-kpi ${hitTone}" data-tip="${esc(chTip('Share of videos performing as HIT or HIT+\nGreen ≥ 50% · Yellow ≥ 25%', 'Videoların HIT veya HIT+ olma oranı\nYeşil ≥ %50 · Sarı ≥ %25'))}"><span>${esc(t('hitV'))}</span><b>${hits} / ${videos.length}</b><small>%${hitPct} ${esc(t('chHitRate'))}</small></div>
    <div class="ch-kpi ${peakTone}" data-tip="${esc(chTip('Highest-viewed video and its publish date\nGreen ≥ 500K · Yellow ≥ 100K', 'En yüksek izlenen video ve yayın tarihi\nYeşil ≥ 500B · Sarı ≥ 100B'))}"><span>${esc(t('chPeak'))}</span><b>${peak ? compact(peak.views) : '-'}</b><small>${peak ? esc(dateStr(peak.date)) : ''}</small></div>
    <div class="ch-kpi ${likeTone}" data-tip="${esc(chTip('Average likes-to-views ratio across uploads\nGreen ≥ 4% · Yellow ≥ 2%', 'Videolardaki ortalama beğeni / izlenme oranı\nYeşil ≥ %4 · Sarı ≥ %2'))}"><span>${esc(t('chLikeRate'))}</span><b>${avgLike}</b><small>${rates.length} ${esc(t('chVideos'))}</small></div>
    <div class="ch-kpi ${cadTone}" data-tip="${esc(chTip('Average days between uploads\nGreen ≤ 3d · Yellow ≤ 7d', 'Videolar arası ortalama yükleme sıklığı\nYeşil ≤ 3g · Sarı ≤ 7g'))}"><span>${esc(t('chCadence'))}</span><b>${cadence}</b><small>${esc(t('chAvgInt'))}</small></div>`

  renderTimeline(videos, channel.subs, avgV, channel.created)
  renderMonthly(videos)
  if ($('chartDist')) $('chartDist').innerHTML = renderDistribution(videos, channel.subs)
  $('chRefresh').onclick = () => fetchDeep(activeCid, true)
  renderGrid()
}

function syncChannelTips() {
  if ($('chBack')) $('chBack').dataset.tip = chTip('Return to search & discovery feed', 'Arama ve keşif listesine geri dön')
  document.querySelectorAll('[data-tlrange]').forEach(b => {
    b.dataset.tip = b.dataset.tlrange === 'all'
      ? chTip('Show full timeline since channel creation', 'Kanalın açılışından itibaren tüm geçmişi göster')
      : chTip('Zoom into analyzed uploads', 'Analiz edilen videolara odaklan')
  })
  const sortTips = {
    score: chTip('Sort by viral % score', 'Viral % skoruna göre sırala'),
    views: chTip('Sort by total views', 'Toplam izlenmeye göre sırala'),
    date: chTip('Sort by publish date', 'Yayın tarihine göre sırala'),
    likes: chTip('Sort by total likes', 'Toplam beğeniye göre sırala')
  }
  document.querySelectorAll('[data-csort]').forEach(b => { b.dataset.tip = sortTips[b.dataset.csort] || '' })
  const hitLbl = document.querySelector('.ch-hit-only')
  if (hitLbl) hitLbl.dataset.tip = chTip('Show only HIT and HIT+ breakout videos', 'Yalnızca HIT ve HIT+ patlama videolarını göster')
}

export function initChannelView({ onSelectVideo, onStateChange, onLoaded } = {}) {
  selectVideoCb = onSelectVideo
  stateChangeCb = onStateChange
  loadedCb = onLoaded
  if ($('chBack')) {
    $('chBack').innerHTML = `<svg class="ic" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg><span data-i18n="backToSearch">${esc(t('backToSearch'))}</span>`
    $('chBack').onclick = closeChannelView
  }
  syncChannelTips()
  document.querySelectorAll('[data-tlrange]').forEach(btn => {
    btn.onclick = () => {
      tlRange = btn.dataset.tlrange
      document.querySelectorAll('[data-tlrange]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)))
      if (state) {
        const avgV = state.videos.length ? Math.round(state.videos.reduce((s, v) => s + (v.views || 0), 0) / state.videos.length) : 0
        renderTimeline(state.videos, state.channel.subs, avgV, state.channel.created)
      }
    }
  })
  document.querySelectorAll('[data-csort]').forEach(btn => {
    btn.onclick = () => {
      sortBy = btn.dataset.csort
      document.querySelectorAll('[data-csort]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)))
      if (state) renderGrid()
    }
  })
  if ($('chHitOnly')) {
    $('chHitOnly').onchange = () => {
      hitOnly = $('chHitOnly').checked
      if (state) renderGrid()
    }
  }
  if ($('chartTimeline')) {
    $('chartTimeline').onclick = e => {
      const pt = e.target.closest('[data-ch-vid]')
      if (!pt || !state || !selectVideoCb) return
      const v = state.videos.find(x => x.id === pt.dataset.chVid)
      if (v) selectVideoCb({ ...v, subs: state.channel.subs, ch: state.channel.title, cid: state.channel.id })
    }
  }
  if ($('chartDist')) {
    $('chartDist').onclick = e => {
      const row = e.target.closest('[data-tier]')
      if (!row || !state) return
      const tier = row.dataset.tier
      selectedTier = selectedTier === tier ? null : tier
      $('chartDist').innerHTML = renderDistribution(state.videos, state.channel.subs)
      renderGrid()
      $('chGrid')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }
  if ($('chActiveFilters')) {
    $('chActiveFilters').onclick = e => {
      const chip = e.target.closest('[data-clear]')
      if (!chip || !state) return
      if (chip.dataset.clear === 'month') {
        selectedMonth = null
        renderMonthly(state.videos)
      }
      if (chip.dataset.clear === 'tier') {
        selectedTier = null
        $('chartDist').innerHTML = renderDistribution(state.videos, state.channel.subs)
      }
      renderGrid()
    }
  }
  if ($('chGrid')) {
    $('chGrid').onclick = e => {
      const card = e.target.closest('[data-ch-vid]')
      if (!card || !state || !selectVideoCb) return
      const v = state.videos.find(x => x.id === card.dataset.chVid)
      if (v) selectVideoCb({ ...v, subs: state.channel.subs, ch: state.channel.title, cid: state.channel.id })
    }
  }
}

export function openChannelView(cid) {
  if (!cid) return
  activeCid = cid
  selectedMonth = null
  selectedTier = null
  tlRange = 'uploads'
  document.querySelectorAll('[data-tlrange]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tlrange === 'uploads')))
  document.body.classList.add('channel-mode')
  $('channelView').hidden = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
  stateChangeCb?.()
  fetchDeep(cid, false)
}

export function closeChannelView() {
  document.body.classList.remove('channel-mode')
  if ($('channelView')) $('channelView').hidden = true
  stateChangeCb?.()
}

export const getActiveChannelId = () => (document.body.classList.contains('channel-mode') ? activeCid : '')

export function refreshChannelLang() {
  syncChannelTips()
  if (state && document.body.classList.contains('channel-mode')) renderPage()
}
