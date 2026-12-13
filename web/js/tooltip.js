let tipEl = null

export function hideTooltip() {
  tipEl?.classList.remove('show')
}

export function initTooltips() {
  tipEl = document.createElement('div')
  tipEl.id = 'tip'
  tipEl.setAttribute('role', 'tooltip')
  document.body.append(tipEl)

  let active = null
  const hide = () => {
    active = null
    tipEl.classList.remove('show')
  }

  document.addEventListener('pointerover', e => {
    const el = e.target.closest('[data-tip]')
    if (!el || !el.dataset.tip || el.getAttribute('aria-expanded') === 'true') return
    active = el
    if (el.dataset.tipScore) {
      tipEl.innerHTML = ''
      const badge = document.createElement('span')
      badge.className = 'tip-score'
      badge.style.background = el.dataset.tipBg
      badge.style.color = el.dataset.tipFg
      badge.textContent = el.dataset.tipScore
      tipEl.append(badge, ' ', document.createTextNode(el.dataset.tip))
    } else {
      tipEl.textContent = el.dataset.tip
    }
    tipEl.classList.add('show')
    const r = el.getBoundingClientRect()
    const tr = tipEl.getBoundingClientRect()
    const left = Math.max(10, Math.min(window.innerWidth - tr.width - 10, r.left + r.width / 2 - tr.width / 2))
    const top = r.top - tr.height - 8 < 8 ? r.bottom + 8 : r.top - tr.height - 8
    tipEl.style.left = left + 'px'
    tipEl.style.top = top + 'px'
  })

  document.addEventListener('pointerout', e => {
    if (active && !e.relatedTarget?.closest?.('[data-tip]')) hide()
  })

  document.addEventListener('scroll', hide, true)
}
