import { getLang, setLang, t } from './i18n.js'
import { esc, icon, poster } from './icons.js'
import { ratio, velocityOf, likeRateOf, scoreOf, scoreColor, hitTier, formatOf, creatorFeed, excludeDiscovery } from './scoring.js'
import { initTooltips, hideTooltip } from './tooltip.js'
import { initChannelView, openChannelView, closeChannelView, refreshChannelLang, getActiveChannelId } from './channel.js'

const $ = id => document.getElementById(id)
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)))

const compact = n =>
  n == null
    ? '-'
    : new Intl.NumberFormat(getLang() === 'tr' ? 'tr-TR' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
const num = n => (n == null ? '-' : Number(n).toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US'))
const date = s => new Date(s).toLocaleDateString(getLang() === 'tr' ? 'tr-TR' : 'en-US')
const time = n => [...(n >= 3600 ? [Math.floor(n / 3600)] : []), Math.floor(n / 60) % 60, n % 60].map((x, i) => (i ? String(x).padStart(2, '0') : x)).join(':')
const url = id => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id)
const read = k => new Set(JSON.parse(localStorage.getItem(k) || '[]'))

const CAT_IDS = [2, 15, 17, 19, 20, 22, 23, 24, 25, 26, 27, 28]
function populateCategories() {
  const catVal = $('category').value, srcVal = $('source').value
  const options = CAT_IDS.map(id => `<option value="${id}">${esc(t('cat' + id))}</option>`).join('')
  $('category').innerHTML = `<option value="">${esc(t('all'))}</option>${options}`
  $('source').innerHTML = `<option value="">${esc(t('catAuto'))}</option>${options}`
  $('category').value = catVal
  $('source').value = srcVal
}
populateCategories()
function syncDaysOptions() {
  const val = $('days').value
  $('days').innerHTML = $('age').innerHTML
  $('days').lastChild.remove()
  if (val) $('days').value = val
}
syncDaysOptions()

const demo = [
  ['Kara deliğin içine düşersen ne olur?', 'Kozmik Notlar', 'OLAY\nUFKU', 28, 1240000, 3210, 48320, 891, 4, 59, '#ffba59', '#aa3927'],
  ['20 yıldır çalışmayan motoru hayata döndürdüm', 'Atölye 7', 'YENİDEN\nDOĞDU', 2, 836520, 7940, 29532, 601, 12, 46, '#c0ff69', '#42855f'],
  ['Okyanusun en sessiz 5 canlısı', 'Mavi Katman', 'DERİN\nSULAR', 15, 653218, 1890, 13295, 345, 6, 58, '#60dcec', '#1a62ab'],
  ['Kayıp şehrin son haritası', 'Atlas Arşivi', 'KAYIP\nŞEHİR', 27, 430100, 2800, 11000, 97, 3, 76, '#dfb879', '#764935'],
  ['Bir oyun nasıl unutulur?', 'Piksel', 'GAME\nOVER', 20, 312810, 975, 7150, 440, 9, 41, '#fb8ec8', '#7e439a'],
  ['Minyatür ev yapımı • 30 gün', 'Minik Yapılar', '1:24\nÖLÇEK', 26, 145290, 4250, 6200, 81, 17, 89, '#ffa392', '#a54d4b']
].map(([title, ch, p, cat, views, subs, likes, comments, d, sec, a, b], i) => ({
  title, ch, poster: p, cat: String(cat), views, subs, likes, comments,
  date: new Date(Date.now() - d * 86400000).toISOString(),
  sec, a, b, id: 'demo' + i, i, total: 12 + i,
  desc: title + ' - ' + ch + ' kanalından kısa özet ve öne çıkan detaylar.',
  tagList: ['shorts', 'bilgi', 'keşfet', ch.toLowerCase()]
}))

const PAGE_SIZE = 24
const initParams = new URLSearchParams(location.search)
const initialTab = initParams.get('tab')
const initialChannel = initParams.get('channel')
const initialVideo = initParams.get('v')
let restoring = !!(initialChannel || initialVideo)
let keyWarning = false, S, tab = ['discover', 'stars', 'hiddenTab'].includes(initialTab) ? initialTab : 'discover', timer, loading = false, lastVisibleNew = 0, lastVisibleTotal = 0
let stars = read('stars'), hidden = read('hidden')
let deck = null, expanded = false, seenCards = new Set(), currentIds = [], dealing = false, pageLimit = PAGE_SIZE
let activeDetailId = null
const activeDownloads = new Map()
const dlDock = document.createElement('div')
dlDock.id = 'dlDock'
document.body.append(dlDock)

function dlCardHtml(dl, isDock) {
  const pct = Math.round(dl.shownPct)
  return `<div class="${isDock ? 'dl-dock-item' : 'dl-inline'}" data-dl-job="${esc(dl.jobId)}"${isDock ? ` data-dl-open="${esc(dl.videoId)}"` : ''}>
    <div class="dl-row">
      <span class="dl-name">${esc(isDock ? dl.title : t('downloading'))}</span>
      <span class="dl-pct">%${pct}</span>
      <button type="button" class="dl-x" data-dl-cancel="${esc(dl.jobId)}" title="×">×</button>
    </div>
    <div class="dl-track"><div class="dl-fill" style="width:${pct}%"></div></div>
  </div>`
}

function updateDownloadProgress(dl) {
  const pct = Math.round(dl.shownPct)
  document.querySelectorAll(`[data-dl-job="${CSS.escape(dl.jobId)}"]`).forEach(el => {
    const p = el.querySelector('.dl-pct')
    const f = el.querySelector('.dl-fill')
    if (p) p.textContent = '%' + pct
    if (f) f.style.width = pct + '%'
  })
}

function renderDownloadUI() {
  const inline = $('dlInline')
  const dockItems = []
  let inlineHtml = ''
  for (const dl of activeDownloads.values()) {
    if (inline && dl.videoId === activeDetailId) inlineHtml = dlCardHtml(dl, false)
    else dockItems.push(dlCardHtml(dl, true))
  }
  if (inline) {
    inline.hidden = !inlineHtml
    inline.innerHTML = inlineHtml
  }
  dlDock.innerHTML = dockItems.join('')
}

document.addEventListener('click', e => {
  const cancelBtn = e.target.closest('[data-dl-cancel]')
  if (!cancelBtn) return
  const jobId = cancelBtn.dataset.dlCancel
  activeDownloads.delete(jobId)
  renderDownloadUI()
  api('download-cancel', { jobId }).catch(() => { })
})
document.addEventListener('click', e => {
  if (e.target.closest('[data-dl-cancel]')) return
  const openEl = e.target.closest('[data-dl-open]')
  if (!openEl) return
  const v = rows().find(x => x.id === openEl.dataset.dlOpen)
  if (v) detail(v)
})

function notify(s) {
  const el = $('notice')
    ; (document.querySelector('dialog[open]') || document.body).append(el)
  el.textContent = s
  el.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => { el.hidden = true }, 6000)
}

async function api(path, data = {}) {
  const r = await fetch('/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  const x = await r.json()
  if (!r.ok) throw Error(x.error)
  return x
}

const hasData = () => S.ready || S.rows.length > 0
const rows = () => (hasData() ? S.rows : demo)

function resetDeck() {
  deck = null
  expanded = false
  pageLimit = PAGE_SIZE
  seenCards.clear()
}

function card(v, fresh) {
  const id = esc(v.id), saved = stars.has(v.id), off = hidden.has(v.id)
  const channel = esc(v.ch), name = esc(v.title)
  const hue = [...v.ch].reduce((sum, l) => sum + l.codePointAt(0), 0) % 360
  const img = hasData() ? '<img loading="lazy" decoding="async" src="https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/hqdefault.jpg" alt="">' : ''
  const score = scoreOf(v), sc = score != null ? scoreColor(score) : null
  return `<article data-id="${id}" class="${fresh ? 'is-new' : hasData() && S?.last?.time ? 'is-old' : ''}" style="--h:${hue}">
    <div class="media">
      <button class="cover" data-detail="${id}" aria-label="Inspect · ${name}">
        ${img ? '<span class="waiting"></span>' : poster(v)}${img}
        <span class="runtime">${time(v.sec)}</span>
        <div class="media-stats">
          <span class="views" data-tip="${num(v.views)} ${t('views')}">${icon('eye')}${compact(v.views)}</span>
          <span class="likes" data-tip="${num(v.likes)} ${t('likes')}">${icon('heart')}${compact(v.likes)}</span>
        </div>
      </button>
      ${score != null ? `<span class="ratio" style="background:${sc.bg};color:${sc.fg}" data-tip="Score %${score} / 500 · ${compact(Math.round(ratio(v)))}× · ${compact(Math.round(velocityOf(v)))}${t('perDay')}${likeRateOf(v) != null ? ' · %' + (likeRateOf(v) * 100).toFixed(1) : ''}">%${score}</span>` : ''}
      ${fresh ? `<span class="new-badge">${esc(t('newBadge'))}</span>` : ''}
      <div class="card-actions">
        <button data-star="${id}" class="mark ${saved ? 'on' : ''}" title="${saved ? 'Unsave' : 'Save'}" aria-pressed="${saved}">${icon('bookmark')}</button>
        <button data-hide="${id}" class="hide-card" title="${off ? 'Restore' : 'Hide'}">${icon(off ? 'eye' : 'hide')}</button>
      </div>
    </div>
    <div class="info">
      <button class="title" data-detail="${id}">${name}</button>
      <div class="channel">
        <span class="initial">${esc([...v.ch.trim()][0] || 'V')}</span>
        ${v.cid ? '<a href="https://www.youtube.com/channel/' + encodeURIComponent(v.cid) + '" target="_blank" rel="noopener" data-tip="' + channel + '">' + channel + '</a>' : '<span>' + channel + '</span>'}
        <span class="subs" data-tip="${num(v.subs)} ${t('subs')}">· ${compact(v.subs)} ${t('subs')}</span>
      </div>
    </div>
  </article>`
}

function closeSort() { $('sortBtn').setAttribute('aria-expanded', 'false'); $('sortList').hidden = true }
function closeLang() { $('uiLangBtn')?.setAttribute('aria-expanded', 'false'); if ($('uiLangList')) $('uiLangList').hidden = true }
function closeQuota() { $('quota')?.setAttribute('aria-expanded', 'false'); if ($('quotaPop')) $('quotaPop').hidden = true }

function renderQuotaPop() {
  if (!S || !$('quotaPop')) return
  const lim = S.limit || 100, rem = Math.max(0, lim - S.used), kc = S.keyCount || 0
  $('quotaPop').innerHTML = `<b>${esc(t('quotaLeft', { r: rem }))}</b><span>${esc(t('quotaNote', { k: kc, u: S.used, l: lim }))}</span>`
}

function applyLang() {
  const uiLang = getLang()
  document.documentElement.lang = uiLang
  if ($('uiLangCode')) $('uiLangCode').textContent = uiLang.toUpperCase()
  if ($('uiLangBtn')) $('uiLangBtn').dataset.tip = t('langTip')
  if ($('quota')) { $('quota').dataset.tip = t('quotaTip'); $('quota').removeAttribute('title') }
  if ($('toggleOld')) $('toggleOld').dataset.tip = uiLang === 'tr' ? 'Eski taramalardan gelen videoları gizle, yalnızca NEW olanları göster' : 'Hide older scan results and show only NEW videos'
  if ($('uiLangList')) for (const b of $('uiLangList').children) b.setAttribute('aria-selected', String(b.dataset.lang === uiLang))
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n) })
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh) })
  populateCategories()
  syncDaysOptions()
  const curOpt = $('sortList')?.querySelector('[aria-selected=true]')
  if (curOpt && $('sortLabel')) $('sortLabel').textContent = curOpt.textContent
  if (!$('quotaPop')?.hidden) renderQuotaPop()
  if (S) render()
  if (activeDetailId) {
    const v = rows().find(x => x.id === activeDetailId)
    if (v) detail(v)
  } else renderDrawerEmpty()
  refreshChannelLang()
}

function markSelectedCard() {
  for (const el of $('grid').querySelectorAll('article')) el.classList.toggle('selected', el.dataset.id === activeDetailId)
}

function renderDrawerEmpty() {
  activeDetailId = null
  markSelectedCard()
  if ($('closeDrawer')) $('closeDrawer').hidden = true
  $('body').innerHTML = `<div class="drawer-empty">
    <div class="drawer-empty-ic">${icon('play')}</div>
    <b>${esc(t('emptyPick'))}</b>
    <span>${esc(t('emptyHint'))}</span>
  </div>`
  renderDownloadUI()
}

function openDrawer() {
  document.body.classList.add('drawer-open')
  $('details').classList.add('open')
  $('details').setAttribute('aria-hidden', 'false')
  $('drawerBackdrop').hidden = window.innerWidth > 860
}

function syncUrl() {
  if (restoring) return
  const p = new URLSearchParams()
  const chId = getActiveChannelId()
  if (chId) p.set('channel', chId)
  else if (tab !== 'discover') p.set('tab', tab)
  if (activeDetailId) p.set('v', activeDetailId)
  const qs = p.toString()
  history.replaceState(null, '', qs ? '/?' + qs : '/')
}

function closeDrawer() {
  document.body.classList.remove('drawer-open')
  $('details').classList.remove('open')
  $('details').setAttribute('aria-hidden', 'true')
  $('drawerBackdrop').hidden = true
  renderDrawerEmpty()
  syncUrl()
}

function drawGrid(matches, isNew) {
  const grid = $('grid')
  const list = matches.slice(0, pageLimit)
  const old = new Set(currentIds)
  currentIds = list.map(v => v.id)
  if (tab === 'discover') currentIds.forEach(id => seenCards.add(id))
  const html = list.map(v => card(v, isNew(v))).join('')
  const empty = tab !== 'discover' ? t('emptyList') : t('noMatch')
  grid.innerHTML = html || '<div class="empty">' + empty + '</div>'
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let index = 0
    for (const el of grid.querySelectorAll('article')) {
      if (index >= 12) break
      if (old.has(el.dataset.id)) continue
      el.animate(
        [{ opacity: 0, transform: 'translateY(19px) scale(.94)' }, { opacity: 1, transform: 'translateY(-2px) scale(1.006)', offset: 0.78 }, { opacity: 1, transform: 'none' }],
        { duration: 300, delay: index++ * 26, easing: 'cubic-bezier(.2,.72,.2,1)', fill: 'backwards' }
      )
    }
  }
  const remaining = matches.length - list.length
  if ($('gridCount')) {
    $('gridCount').innerHTML = `<b>${list.length}</b> / ${matches.length}`
    $('gridCount').dataset.tip = getLang() === 'tr' ? `Ekranda ${list.length} · Toplam ${matches.length}` : `Showing ${list.length} of ${matches.length}`
  }
  $('more').hidden = remaining <= 0
  if (remaining > 0) $('more').innerHTML = esc(t('loadMore')) + ' (' + remaining + ') ' + icon('down')
  dealing = false
  markSelectedCard()
}

async function scanNow() {
  if (loading || S?.busy) return
  if (!S?.ready) return openSettings(true)
  loading = true
  const grid = $('grid')
  grid.setAttribute('aria-busy', 'true')
  document.body.classList.add('scanning')
  $('scan').disabled = true
  $('scan').innerHTML = icon('scan') + t('scanning')
  $('more').hidden = true
  grid.innerHTML = '<div class="skeleton"></div>'.repeat(5)
  let ok = false
  try {
    for (let attempt = 0; attempt < 12; attempt++) {
      S = await api('scan', {})
      ok = true
      tab = 'discover'
      $('sort').value = 'found'
      $('sortLabel').textContent = t('sortFound')
      for (const b of $('sortList').children) b.setAttribute('aria-selected', String(b.dataset.value === 'found'))
      const tNew = S.last?.time
      const hasNew = !!tNew && S.rows.some(v => v.found === tNew && !hidden.has(v.id))
      if (hasNew || S.used >= (S.limit || 100)) break
    }
    dealing = true
  } catch (e) {
    notify(e.message)
  } finally {
    loading = false
    grid.removeAttribute('aria-busy')
    render()
    if (ok) {
      notify(lastVisibleNew > 0 ? t('addedMsg', { n: lastVisibleNew, v: lastVisibleTotal }) : t('noneMsg', { s: S.last?.count || 0, v: lastVisibleTotal }))
    }
  }
}

function render() {
  const c = S.cfg, last = S.last
  document.body.dataset.tab = tab
  const focus = (c.focus || localStorage.getItem('viewFocus')) === 'all' ? 'all' : 'story'
  $('formats').hidden = tab !== 'discover'
  for (const b of $('formats').children) {
    b.setAttribute('aria-pressed', b.dataset.focus === focus)
    b.disabled = loading || S.busy
  }
  if (!hasData() && S.error && !keyWarning) {
    keyWarning = true
    openSettings(true)
    notify(S.error)
  }

  const active = Boolean(S.busy || $('grid').getAttribute('aria-busy') === 'true')
  document.body.classList.toggle('scanning', active)
  $('mode').hidden = S.ready
  $('mode').textContent = S.ready ? (c.auto ? 'Otomatik tarama' : 'Manuel tarama') : hasData() ? 'Kayıtlı sonuçlar' : 'Örnek veriler'
  const lim = S.limit || 100
  $('quota').innerHTML = '<i style="--usage:' + Math.min(100, Math.round((S.used / lim) * 100)) + '%"></i><b>' + S.used + '</b> / ' + lim
  $('scan').innerHTML = icon('scan') + (!S.ready ? t('connect') : active ? t('scanning') : t('scan'))
  $('scan').disabled = active || loading
  const label = [(last?.cat ? t('cat' + last.cat) : ''), last?.lang && [...$('language').options].find(o => o.value === last.lang)?.textContent, last?.q].filter(Boolean).join(' / ')
  $('status').textContent = last ? label : ' '
  $('status').title = last ? new Date(last.time).toLocaleString('tr-TR') : ''
  $('warning').hidden = !S.error
  $('warning').textContent = S.error
  for (const id of ['discover', 'stars', 'hiddenTab']) $(id).classList.toggle('on', tab === id)

  const term = $('term').value.trim().toLowerCase().replaceAll('\u0307', '')
  const max = $('max').value, min = $('min').value, cat = $('category').value, len = $('length').value, sort = $('sort').value
  let matches = rows()
    .filter(v => {
      if (!(v.sec > 0 && v.sec <= 180)) return false
      if (tab === 'stars') return stars.has(v.id)
      if (tab === 'hiddenTab') return hidden.has(v.id)
      if (excludeDiscovery(v)) return false
      const type = formatOf(v)
      if (focus === 'story' && type !== 'hook' && type !== 'story') return false
      return (
        !hidden.has(v.id) &&
        (!max || (v.subs != null && v.subs <= +max)) &&
        v.views >= +min &&
        (!cat || cat === v.cat) &&
        (!len || (v.sec > { 15: 0, 30: 15, 60: 30, 180: 60 }[len] && v.sec <= +len)) &&
        Date.now() - Date.parse(v.date) < +$('age').value * 86400000 &&
        (v.title + ' ' + v.ch).toLowerCase().replaceAll('\u0307', '').includes(term)
      )
    })
    .sort((a, b) =>
      sort === 'found' ? (b.found || 0) - (a.found || 0) || ratio(b) - ratio(a) :
        sort === 'ratio' ? ratio(b) - ratio(a) :
          sort === 'subs' ? (a.subs ?? Infinity) - (b.subs ?? Infinity) :
            sort === 'date' ? Date.parse(b.date) - Date.parse(a.date) :
              (b[sort] ?? -1) - (a[sort] ?? -1)
    )

  const creators = tab === 'discover' && $('creators').checked
  $('creatorSwitch').hidden = tab !== 'discover'
  if (tab === 'discover' && focus === 'story' && sort === 'found') {
    matches.sort((a, b) => (b.found || 0) - (a.found || 0) || Number(formatOf(b) === 'hook') - Number(formatOf(a) === 'hook'))
  }
  if (creators) matches = creatorFeed(matches)
  const isNew = v => !!last?.time && v.found === last.time
  lastVisibleNew = matches.filter(isNew).length
  const canHideOld = tab === 'discover' && !!last?.time
  if ($('toggleOld')) $('toggleOld').hidden = !canHideOld
  if (canHideOld && $('toggleOld')?.getAttribute('aria-pressed') === 'true') {
    matches = matches.filter(isNew)
  }
  lastVisibleTotal = matches.length
  if (tab === 'discover' && last?.fresh != null && lastVisibleNew) $('status').textContent += ' · ' + lastVisibleNew + ' new'

  $('filterToggle').hidden = tab !== 'discover'
  document.querySelector('.filters').hidden = tab !== 'discover' || $('filterToggle').getAttribute('aria-expanded') !== 'true'
  $('reset').hidden = document.querySelector('.filters').hidden
  drawGrid(matches, isNew)
}

async function detail(v) {
  activeDetailId = v.id
  markSelectedCard()
  syncUrl()
  const real = hasData()
  const tagsText = x => (x.tagList && x.tagList.length ? x.tagList.join(', ') : x.tags ? x.tags.split(/\s+/).filter(Boolean).join(', ') : t('noTags'))
  const score = scoreOf(v), sc = score != null ? scoreColor(score) : null
  const chHtml =
    real && v.cid
      ? `<a class="drawer-ch-link" target="_blank" href="https://www.youtube.com/channel/${encodeURIComponent(v.cid)}" data-tip="${esc(v.ch)} · ${esc(t('openCh'))}"><span>${esc(v.ch)}</span>${icon('external')}</a>`
      : `<span class="drawer-ch" data-tip="${esc(v.ch)}">${esc(v.ch)}</span>`
  const freshScript = v.scriptV === 2 && v.script

  $('body').innerHTML = `
    <div class="drawer-hero">
      <div class="drawer-ch-row">
        ${chHtml}
        ${score != null ? `<span class="drawer-ratio" style="background:${sc.bg};color:${sc.fg}" data-tip="Score %${score} / 500 · ${compact(Math.round(ratio(v)))}× · ${compact(Math.round(velocityOf(v)))}${t('perDay')}${likeRateOf(v) != null ? ' · %' + (likeRateOf(v) * 100).toFixed(1) : ''}">%${score}</span>` : ''}
      </div>
      <div class="drawer-stats">
        <div class="stat-chip" data-tip="${num(v.views)} ${t('views')}">${icon('eye')}${compact(v.views)}</div>
        <div class="stat-chip" data-tip="${num(v.subs)} ${t('subs')}">${icon('user')}${compact(v.subs)}</div>
        <div class="stat-chip" data-tip="${num(v.likes)} ${t('likes')}">${icon('heart')}${compact(v.likes)}</div>
        <div class="stat-chip" data-tip="${esc(t('dur'))}">${icon('time')}${time(v.sec)}</div>
      </div>
    </div>
    ${real ? `<div class="drawer-actions">
      <a class="act-btn primary" target="_blank" href="${url(v.id)}" data-tip="${esc(t('openVid'))}">${icon('external')}${esc(t('videoBtn'))}</a>
      <button class="act-btn" id="recent" data-tip="${esc(t('recentTip'))}">${icon('list')}${esc(t('recentBtn'))}</button>
    </div><div id="other"></div>` : ''}
    <div class="detail-block">
      <div class="detail-label"><span data-tip="${esc(t('titleLbl'))}">${esc(t('titleLbl'))}</span><button class="icon-mini" id="copyTitle" data-tip="${esc(t('copy'))}">${icon('copy')}</button></div>
      <div class="detail-box detail-title-box" id="detailTitle">${esc(v.title)}</div>
    </div>
    <div class="detail-block">
      <div class="detail-label"><span data-tip="${esc(t('descLbl'))}">${esc(t('descLbl'))}</span><button class="icon-mini" id="copyDesc" data-tip="${esc(t('copy'))}">${icon('copy')}</button></div>
      <div class="detail-box desc-box" id="detailDesc">${esc(v.desc || t('noDesc'))}</div>
    </div>
    <div class="detail-block">
      <div class="detail-label"><span data-tip="${esc(t('tagsLbl'))}">${esc(t('tagsLbl'))}</span><button class="icon-mini" id="copyTags" data-tip="${esc(t('copy'))}">${icon('copy')}</button></div>
      <div class="detail-box" id="detailTags">${esc(tagsText(v))}</div>
    </div>
    ${real ? `<div class="detail-block">
      <div class="detail-label">
        <span>${esc(t('videoBtn'))}</span>
        <div style="display:flex;align-items:center;gap:6px">
          <button type="button" class="icon-mini" id="copyLink" data-tip="${esc(t('copyLink'))}">${icon('link')}</button>
          <span class="dl-anchor"><div id="dlInline" class="dl-float" hidden></div><button type="button" class="icon-mini" id="downloadVid" data-tip="${esc(t('download'))}">${icon('download')}</button></span>
        </div>
      </div>
      <div class="drawer-player" id="drawerPlayer" data-tip="${esc(t('playTip'))}">
        <img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg" alt="">
        <span class="drawer-play-btn">${icon('play')}</span>
      </div>
    </div>
    <div class="detail-block">
      <div class="detail-label"><span id="scriptLabel" data-tip="${esc(t('scriptLbl'))}">${esc(t('scriptLbl'))}${v.scriptLang ? ' (' + esc(v.scriptLang.toUpperCase()) + ')' : ''}</span><button class="icon-mini" id="copyScript" data-tip="${esc(t('copy'))}">${icon('copy')}</button></div>
      <div class="detail-box desc-box" id="detailScript">${freshScript ? esc(v.script) : esc(t('loading'))}</div>
    </div>` : ''}
  `
  openDrawer()
  if ($('closeDrawer')) $('closeDrawer').hidden = false
  renderDownloadUI()

  const copyVal = async txt => {
    try { await navigator.clipboard.writeText(txt); notify(t('copied')) } catch { notify('Kopyalanamadı') }
  }
  $('copyTitle').onclick = () => copyVal(v.title)
  $('copyDesc').onclick = () => copyVal($('detailDesc').textContent)
  $('copyTags').onclick = () => copyVal($('detailTags').textContent)
  if (!real) return

  if ($('drawerPlayer')) {
    $('drawerPlayer').onclick = e => {
      e.stopPropagation()
      $('drawerPlayer').removeAttribute('data-tip')
      hideTooltip()
      $('drawerPlayer').innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(v.id)}?autoplay=1&rel=0&fs=1" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
    }
  }
  if ($('copyLink')) $('copyLink').onclick = () => copyVal(url(v.id))
  if ($('downloadVid')) {
    $('downloadVid').onclick = async () => {
      const btn = $('downloadVid')
      btn.disabled = true
      try {
        const { jobId } = await api('download-start', { id: v.id })
        const dl = { jobId, videoId: v.id, title: v.title, realPct: 4, shownPct: 4, done: false, error: '' }
        activeDownloads.set(jobId, dl)
        renderDownloadUI()
        const creep = setInterval(() => {
          if (!activeDownloads.has(jobId) || dl.done) return
          const cap = dl.realPct <= 10 ? 18 : Math.min(96, dl.realPct + 4)
          const target = Math.min(cap, Math.max(dl.realPct, dl.shownPct + (dl.realPct <= 10 ? 0.8 : 0.3)))
          dl.shownPct += (target - dl.shownPct) * 0.35
          updateDownloadProgress(dl)
        }, 120)
        try {
          while (activeDownloads.has(jobId)) {
            await new Promise(r => setTimeout(r, 300))
            if (!activeDownloads.has(jobId)) break
            const st = await api('download-status', { jobId })
            dl.realPct = st.pct
            dl.done = st.done
            dl.error = st.error
            if (st.done) {
              if (st.error) throw Error(st.error)
              dl.shownPct = 100
              updateDownloadProgress(dl)
              const a = document.createElement('a')
              a.href = '/download-file?job=' + encodeURIComponent(jobId)
              a.download = `openscout-${v.id}.mp4`
              a.click()
              setTimeout(() => { activeDownloads.delete(jobId); renderDownloadUI() }, 900)
              break
            }
          }
        } finally {
          clearInterval(creep)
        }
      } catch (e) {
        notify(e.message)
        for (const [k, d] of activeDownloads) {
          if (d.videoId === v.id && d.error) activeDownloads.delete(k)
        }
        renderDownloadUI()
      } finally {
        btn.disabled = false
      }
    }
  }
  $('copyScript').onclick = () => copyVal($('detailScript').textContent)

  if (!freshScript) {
    api('transcript', { id: v.id }).then(res => {
      if (res.script) { v.script = res.script; v.scriptLang = res.lang || ''; v.scriptV = 2 }
      if (activeDetailId === v.id) {
        if ($('detailScript')) $('detailScript').textContent = res.script || t('noScript')
        if ($('scriptLabel') && res.lang) $('scriptLabel').textContent = t('scriptLbl') + ' (' + res.lang.toUpperCase() + ')'
      }
    }).catch(() => {
      if (activeDetailId === v.id && $('detailScript')) $('detailScript').textContent = t('errScript')
    })
  }

  if (v.desc === undefined) {
    api('video', { id: v.id }).then(meta => {
      v.desc = meta.desc || ''
      v.tagList = meta.tagList || []
      if ($('detailDesc')) $('detailDesc').textContent = v.desc || t('noDesc')
      if ($('detailTags')) $('detailTags').textContent = tagsText(v)
    }).catch(() => { })
  }

  $('recent').hidden = !S.ready
  const out = $('other')
  const loadRecent = async (force = false) => {
    const btn = $('recent')
    if (!force && out.dataset.loaded === '1') { out.hidden = !out.hidden; return }
    btn.disabled = true; out.hidden = false; out.textContent = t('loading')
    try {
      const list = (await api('recent', { id: v.id, force })).filter(x => !excludeDiscovery(x))
      if (!list.length) { out.textContent = t('noMatch'); btn.disabled = false; return }
      if (v.cid && S?.cachedRecent && !S.cachedRecent.includes(v.cid)) S.cachedRecent.push(v.cid)
      const totalViews = list.reduce((s, x) => s + (x.views || 0), 0)
      const avgViews = Math.round(totalViews / list.length)
      const maxViews = Math.max(...list.map(x => x.views || 0))
      const hits = list.filter(x => hitTier(x, v.subs) !== '').length
      const hitPct = Math.round((hits / list.length) * 100)
      const hsc = scoreColor(hitPct * 5)
      out.innerHTML = `<div class="recent-wrap">
        <div class="ch-summary">
          <span>${esc(t('summary', { n: list.length }))}</span>
          <div style="display:flex;align-items:center;gap:6px">
            <button type="button" class="copy-mini" id="refreshRecent" data-tip="Refresh">${icon('reset')}</button>
            <span class="hit-pill" style="background:${hsc.bg};color:${hsc.fg}" data-tip="${esc(t('hitTip', { n: hits, t: list.length, p: hitPct }))}">%${hitPct} hit</span>
          </div>
        </div>
        <div class="ch-metrics">
          <div class="ch-m" data-tip="${esc(t('avgV'))}: ${num(avgViews)}"><span>${esc(t('avgV'))}</span><b>${compact(avgViews)}</b></div>
          <div class="ch-m" data-tip="${esc(t('totV'))}: ${num(totalViews)}"><span>${esc(t('totV'))}</span><b>${compact(totalViews)}</b></div>
          <div class="ch-m" data-tip="${esc(t('hitV'))}"><span>${esc(t('hitV'))}</span><b>${hits} / ${list.length}</b></div>
          <div class="ch-m" data-tip="${esc(t('maxV'))}: ${num(maxViews)}"><span>${esc(t('maxV'))}</span><b>${compact(maxViews)}</b></div>
        </div>
        ${v.cid ? `<button type="button" class="act-btn primary ch-deep-btn" id="openChDeep">${icon('external')}${esc(t('moreDetails'))}</button>` : ''}
        <div class="recent-list">${list.map(x => {
        const xObj = { ...x, subs: v.subs }
        const xs = scoreOf(xObj), xsc = xs != null ? scoreColor(xs) : null, lr = likeRateOf(xObj), vel = Math.round(velocityOf(xObj)), tier = hitTier(x, v.subs)
        const tipText = [
          `${tier || 'Normal'}`,
          `${num(x.views)} ${t('views')} · ${num(x.likes)} ${t('likes')}${lr != null ? ' (%' + (lr * 100).toFixed(1) + ')' : ''}`,
          `${compact(vel)}${t('perDay')}${v.subs ? ' · ' + compact(Math.round(ratio(xObj))) + '×' : ''}`
        ].join('\n')
        return `<a class="recent-item" target="_blank" href="${url(x.id)}" data-tip="${esc(tipText)}"${xsc ? ` data-tip-score="%${xs}" data-tip-bg="${xsc.bg}" data-tip-fg="${xsc.fg}"` : ''}>
            <img src="https://i.ytimg.com/vi/${encodeURIComponent(x.id)}/mqdefault.jpg" alt="" loading="lazy">
            <div class="recent-info">
              <div class="recent-title">${esc(x.title)}</div>
              <div class="recent-meta">${xsc ? `<span class="recent-score" style="background:${xsc.bg};color:${xsc.fg}">%${xs}</span>` : ''}${compact(x.views)} · ${icon('heart')}${compact(x.likes)} · ${time(x.sec)} · ${date(x.date)}${tier ? `<span class="hit-tag${tier === 'HIT+' ? ' plus' : ''}">${tier}</span>` : ''}</div>
            </div>
          </a>`
      }).join('')}</div>
      </div>`
      out.dataset.loaded = '1'
      if ($('refreshRecent')) $('refreshRecent').onclick = () => loadRecent(true)
      if ($('openChDeep')) $('openChDeep').onclick = () => {
        if (window.innerWidth <= 860) closeDrawer()
        openChannelView(v.cid)
      }
      btn.disabled = false
    } catch (err) {
      out.textContent = err.message
      btn.disabled = false
    }
  }
  $('recent').onclick = () => loadRecent(false)
  if (v.cid && S?.cachedRecent?.includes(v.cid)) loadRecent(false)
}

function setSettingsTab(name) {
  $('tabScan').hidden = name !== 'scan'
  $('tabApi').hidden = name !== 'api'
  for (const b of document.querySelectorAll('[data-stab]')) b.setAttribute('aria-selected', String(b.dataset.stab === name))
}
for (const b of document.querySelectorAll('[data-stab]')) b.onclick = () => setSettingsTab(b.dataset.stab)

function renderKeys() {
  const list = $('keyList')
  if (!list || !S) return
  list.innerHTML = (S.keysMasked || []).map(k => `<div class="key-row"><span>${esc(k.mask)}</span>${S.env ? '' : `<div style="display:flex;align-items:center;gap:4px"><button type="button" class="icon-mini" data-copy-key="${k.idx}" data-tip="${esc(t('copy'))}">${icon('copy')}</button><button type="button" data-rm-key="${k.idx}" title="Remove">×</button></div>`}</div>`).join('')
  $('forget').hidden = !S.ready || S.env
  $('connect').disabled = S.env
}

function openSettings(focusApi = false) {
  const c = S.cfg
  $('query').value = c.q; $('source').value = c.cat; $('days').value = c.days; $('language').value = c.lang
  $('auto').checked = c.auto; $('auto').disabled = !S.ready
  $('secret').value = ''; renderKeys()
  setSettingsTab(focusApi ? 'api' : 'scan')
  $('plan').showModal()
  if (focusApi) $('secret').focus()
}

async function update(path, b, dialog) {
  try { loading = true; render(); S = await api(path, b); if (dialog) $(dialog).close(); return true }
  catch (e) { notify(e.message); return false }
  finally { loading = false; render() }
}

function initDrawerResize() {
  const clampW = w => Math.max(280, Math.min(w, Math.min(780, window.innerWidth - 260)))
  const savedW = +localStorage.getItem('vsDrawerW')
  if (savedW) document.documentElement.style.setProperty('--drawer-w', clampW(savedW) + 'px')
  const handle = $('drawerResize')
  if (!handle) return
  handle.onpointerdown = e => {
    e.preventDefault()
    document.body.classList.add('resizing')
    const move = ev => { document.documentElement.style.setProperty('--drawer-w', clampW(ev.clientX) + 'px') }
    const up = ev => {
      document.body.classList.remove('resizing')
      localStorage.setItem('vsDrawerW', String(clampW(ev.clientX)))
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
}

document.addEventListener('click', e => {
  if (!e.target.closest('.sort-menu')) closeSort()
  if (!e.target.closest('.lang-menu')) closeLang()
  if (!e.target.closest('.quota-menu')) closeQuota()
  if (!e.target.isConnected) return
  if (window.innerWidth <= 860 && $('details').classList.contains('open') && !e.target.closest('#details') && !e.target.closest('[data-detail]')) closeDrawer()
})
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSort(); closeLang(); closeQuota(); closeDrawer() } })

$('sortBtn').onclick = () => { hideTooltip(); const open = $('sortBtn').getAttribute('aria-expanded') !== 'true'; $('sortBtn').setAttribute('aria-expanded', String(open)); $('sortList').hidden = !open }
$('sortList').onclick = e => {
  const opt = e.target.closest('[data-value]'); if (!opt) return
  $('sort').value = opt.dataset.value; $('sortLabel').textContent = opt.textContent
  for (const b of $('sortList').children) b.setAttribute('aria-selected', String(b === opt))
  closeSort(); resetDeck(); render()
}
$('uiLangBtn').onclick = () => { hideTooltip(); const open = $('uiLangBtn').getAttribute('aria-expanded') !== 'true'; $('uiLangBtn').setAttribute('aria-expanded', String(open)); $('uiLangList').hidden = !open }
$('uiLangList').onclick = e => { const opt = e.target.closest('[data-lang]'); if (!opt) return; setLang(opt.dataset.lang); closeLang(); applyLang() }
$('quota').onclick = () => { hideTooltip(); const open = $('quota').getAttribute('aria-expanded') !== 'true'; $('quota').setAttribute('aria-expanded', String(open)); $('quotaPop').hidden = !open; if (open) renderQuotaPop() }

$('closeDrawer').onclick = closeDrawer
$('drawerBackdrop').onclick = closeDrawer
$('grid').addEventListener('error', e => {
  if (e.target.tagName !== 'IMG') return
  const cover = e.target.closest('.cover')
  const v = rows().find(x => x.id === cover.dataset.detail)
  if (v) cover.querySelector('.waiting')?.replaceWith(document.createRange().createContextualFragment(poster(v)))
  e.target.remove()
}, true)
$('grid').onclick = e => {
  const d = e.target.closest('button')?.dataset; if (!d) return
  if (d.detail) return detail(rows().find(x => x.id === d.detail))
  const kind = d.star ? 'stars' : 'hidden', list = d.star ? stars : hidden, id = d.star || d.hide
  const on = !list.has(id)
  if (on) list.add(id); else list.delete(id)
  localStorage.setItem(kind, JSON.stringify([...list])); render()
  api('prefs', { kind, id, on }).then(next => { S = next }).catch(() => { })
}
for (const id of ['discover', 'stars', 'hiddenTab']) $(id).onclick = () => { closeChannelView(); tab = id; resetDeck(); render(); syncUrl() }
$('formats').onclick = async e => {
  const focus = e.target.closest('button')?.dataset.focus
  if (!focus || loading || S.busy) return
  if (await update('config', { ...S.cfg, focus })) {
    localStorage.setItem('viewFocus', focus); resetDeck(); render()
    if (S.cfg.q) notify('Custom search active.')
  }
}
$('filterToggle').onclick = () => {
  const show = $('filterToggle').getAttribute('aria-expanded') !== 'true'
  $('filterToggle').setAttribute('aria-expanded', String(show))
  document.querySelector('.filters').hidden = !show
  $('reset').hidden = !show
}
$('creators').checked = localStorage.getItem('creatorView') !== 'off'
$('creators').onchange = () => { localStorage.setItem('creatorView', $('creators').checked ? 'on' : 'off'); resetDeck(); render() }
if ($('toggleOld')) {
  $('toggleOld').setAttribute('aria-pressed', localStorage.getItem('vsHideOld') === '1' ? 'true' : 'false')
  $('toggleOld').onclick = () => {
    const next = $('toggleOld').getAttribute('aria-pressed') !== 'true'
    $('toggleOld').setAttribute('aria-pressed', String(next))
    localStorage.setItem('vsHideOld', next ? '1' : '0')
    resetDeck()
    render()
  }
}
for (const id of ['term', 'min', 'max', 'category', 'age', 'length', 'sort']) $(id).oninput = () => { resetDeck(); render() }
$('more').onclick = () => { pageLimit += PAGE_SIZE; render() }
$('reset').onclick = () => { for (const id of ['term', 'min', 'max', 'category', 'length']) $(id).value = ''; $('age').value = 99999; resetDeck(); render() }
document.querySelectorAll('dialog .close').forEach(el => { el.onclick = () => el.closest('dialog')?.close() })
$('plan').addEventListener('click', e => {
  const r = $('plan').getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('plan').close()
})
$('keyList').onclick = async e => {
  const copyBtn = e.target.closest('[data-copy-key]')
  if (copyBtn) {
    try {
      const res = await api('key', { action: 'copy', idx: +copyBtn.dataset.copyKey })
      await navigator.clipboard.writeText(res.key)
      notify(t('copied'))
    } catch (err) {
      notify(err.message || 'Could not copy')
    }
    return
  }
  const btn = e.target.closest('[data-rm-key]')
  if (btn) update('key', { action: 'remove', idx: +btn.dataset.rmKey }).then(() => renderKeys())
}
$('options').onclick = () => openSettings(false)
$('save').onclick = async () => { const days = +$('days').value; if (await update('config', { focus: S.cfg.focus, q: $('query').value, cat: $('source').value, lang: $('language').value, days, auto: $('auto').checked }, 'plan')) { $('age').value = days; resetDeck(); render(); notify('Scan settings saved.') } }
$('connect').onclick = async () => { const key = $('secret').value.trim(); if (!key) return notify('Enter an API key first.'); $('connect').disabled = true; if (await update('key', { action: 'add', key })) { $('secret').value = ''; renderKeys(); notify('API key added.') } $('connect').disabled = false }
$('forget').onclick = () => update('key', { action: 'clear' }).then(() => renderKeys())
$('scan').onclick = scanNow

async function refresh() {
  if (loading) return
  try {
    let next = await api('state')
    if (!S && ((next.stars?.length === 0 && stars.size) || (next.hidden?.length === 0 && hidden.size))) {
      next = await api('prefs', { sync: true, stars: [...stars], hidden: [...hidden] })
    }
    if (Array.isArray(next.stars)) { stars = new Set(next.stars); localStorage.setItem('stars', JSON.stringify(next.stars)) }
    if (Array.isArray(next.hidden)) { hidden = new Set(next.hidden); localStorage.setItem('hidden', JSON.stringify(next.hidden)) }
    if (!loading) {
      if (S && next.last?.time !== S.last?.time && tab === 'discover') { dealing = true; $('sort').value = 'found' }
      const changed = !S || S.ready !== next.ready || S.busy !== next.busy || S.used !== next.used || S.limit !== next.limit || S.last?.time !== next.last?.time || S.rows.length !== next.rows.length || S.error !== next.error || JSON.stringify(S.cfg) !== JSON.stringify(next.cfg)
      S = next
      if (changed) render()
    }
  } catch {
    notify('Could not reach the local server. Run node server.mjs in the terminal.')
  }
}

initTooltips()
initDrawerResize()
initChannelView({
  onSelectVideo: v => detail(v),
  onStateChange: syncUrl,
  onLoaded: chState => {
    if (initialVideo && !activeDetailId && chState?.videos) {
      const v = chState.videos.find(x => x.id === initialVideo)
      if (v) detail({ ...v, subs: chState.channel.subs, ch: chState.channel.title, cid: chState.channel.id })
    }
  }
})
applyLang()
if (initialChannel) openChannelView(initialChannel)
refresh().then(() => {
  if (initialVideo) {
    const v = rows().find(x => x.id === initialVideo)
    if (v) detail(v)
  }
  restoring = false
  syncUrl()
  if (initParams.get('settings') === '1') {
    if (S) openSettings(false)
  }
})
setInterval(() => { if (!document.hidden && (S?.cfg.auto || S?.busy || !S)) refresh() }, 30000)
for (const width of [720, 960, 1190]) matchMedia('(max-width:' + width + 'px)').addEventListener('change', () => { if (S && !loading && !expanded && deck === null) render() })
