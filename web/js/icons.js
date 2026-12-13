export const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export const shapes = {
  dots: 'M5 12h.1M12 12h.1M19 12h.1',
  gear: 'M10 2h4l.7 2.6 2 .9 2.5-1.2 2 3.5-2 1.9v4.6l2 1.9-2 3.5-2.5-1.2-2 .9L14 22h-4l-.7-2.6-2-.9-2.5 1.2-2-3.5 2-1.9V9.7l-2-1.9 2-3.5 2.5 1.2 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  list: 'M4 6h.1M4 12h.1M4 18h.1M9 6h12M9 12h12M9 18h12',
  filter: 'M3 5h18l-7 8v6l-4 2v-8Z',
  radar: 'M21.5 10a9.6 9.6 0 1 1-6-7 M17.6 11a5.7 5.7 0 1 1-5-4.7 M12 12 21 3 M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  down: 'M6 9l6 6 6-6',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16.5 7.5l-3 6-6 3 3-6z',
  bookmark: 'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5z',
  hide: 'M3 3l18 18M9 5.5Q17 3 22 12l-3 4M6 6Q3 9 2 12q6 10 15 6M10 10a3 3 0 0 0 4 4',
  key: 'M15 3a6 6 0 1 1-1 12L8 21H3v-5l6-6a6 6 0 0 1 6-7M16 8h.2',
  scan: 'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M2 12h20',
  tune: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  user: 'M8 7a4 4 0 1 1 8 0 4 4 0 1 1-8 0M4 21a8 7 0 0 1 16 0',
  eye: 'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  calendar: 'M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',
  reset: 'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  sort: 'M4 6h16M4 12h11M4 18h6',
  up: 'M3 17l7-7 4 4 7-8m-6 0h6v6',
  external: 'M6 18 18 6M6 6h12v12',
  pause: 'M9 6v12M15 6v12',
  play: 'M6 4l13 8-13 8z',
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  tag: 'M5 9h14M4 15h14M10 4 7 20M17 4l-3 16',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  heart: 'M12 21 3 12C-2 4 8 0 12 7 16 0 26 4 21 12Z',
  comment: 'M4 4h16v13H9l-5 4Z',
  copy: 'M9 9h10v10H9zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  coffee: 'M18 8h1a4 4 0 0 1 0 8h-1M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8zM6 1v3M10 1v3M14 1v3'
}

const filledShapes = {
  linkedin: 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z',
  github: 'M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33s1.71.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z'
}

export const icon = k =>
  Object.hasOwn(filledShapes, k)
    ? '<svg class="ic ic-fill" aria-hidden="true" viewBox="0 0 24 24"><path d="' + filledShapes[k] + '"/></svg>'
    : '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><path d="' + shapes[k] + '"/></svg>'

export function poster(v) {
  const seed = [...v.id].reduce((s, c) => (Math.imul(s, 31) + c.charCodeAt(0)) >>> 0, 17)
  const palette = [['#13203B', '#65D0F4'], ['#102347', '#F2F7A0'], ['#182B4D', '#578EF5'], ['#0F2942', '#65D0F4'], ['#16243E', '#F2F7A0'], ['#12203A', '#578EF5'], ['#15294A', '#65D0F4']]
  const [bg, ink] = palette[seed % palette.length]
  const type = (seed >>> 5) % 5
  const label = esc(v.ch.slice(0, 24))
  let art = ''
  for (let j = 0; j < 54; j++) {
    const u = j / 53, t = u * Math.PI * 2
    const a = type === 0 ? 36 + 48 * u : type === 1 ? 46 : type === 2 ? 65 : type === 3 ? 70 : 60
    const b = type === 0 ? 23 : type === 1 ? 26 : 17 + 12 * Math.cos(t * 2)
    const x = type === 0 ? 14 * Math.cos(t) : type === 1 ? 50 * Math.cos(t) : type === 2 ? 32 * Math.sin(t * 2) : type === 3 ? 0 : 38 * Math.cos(t)
    const y = type === 0 ? 26 * Math.sin(t) : type === 1 ? 50 * Math.sin(t) : type === 2 ? 65 * (2 * u - 1) : type === 3 ? 65 * (2 * u - 1) : 45 * Math.sin(t * 2)
    const angle = type === 3 ? 35 * Math.cos(t) : type === 2 ? 20 * Math.cos(t) : type === 0 ? 180 * u : type === 1 ? 180 * u : 360 * u
    art += '<ellipse rx="' + a.toFixed(1) + '" ry="' + b.toFixed(1) + '" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + angle.toFixed(1) + ')"/>'
  }
  return '<span class="poster" style="--bg:' + bg + ';--ink:' + ink + '"><svg viewBox="-110 -110 220 220" fill="none" stroke="currentColor" stroke-width=".84" aria-hidden="true"><g transform="rotate(' + (seed % 70 - 35) + ')">' + art + '</g></svg><b>' + label + '</b></span>'
}
