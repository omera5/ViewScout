export const parseKeys = s =>
  String(s || '')
    .split(/[\r\n,]+/)
    .map(x => x.trim())
    .filter(Boolean)

export const duration = s => {
  const [, d, h, m, t] = s?.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/) || []
  return (+d || 0) * 86400 + (+h || 0) * 3600 + (+m || 0) * 60 + (+t || 0)
}

export function createYouTubeClient(initialKeys) {
  let keys = [...initialKeys]
  let activeKeyIdx = 0

  const getKeys = () => keys
  const setKeys = next => {
    keys = [...next]
    activeKeyIdx = 0
  }
  const limit = () => Math.max(1, keys.length) * 100

  async function yt(method, args, explicitKey = null) {
    const pool = explicitKey
      ? [explicitKey]
      : keys.length
        ? keys.map((_, i) => keys[(activeKeyIdx + i) % keys.length])
        : []

    for (let i = 0; i < pool.length; i++) {
      const cur = pool[i]
      let r
      try {
        r = await fetch(
          'https://www.googleapis.com/youtube/v3/' + method + '?' + new URLSearchParams(args),
          { headers: { 'X-Goog-Api-Key': cur }, signal: AbortSignal.timeout(15000) }
        )
        const data = await r.json()
        if (r.ok) return method === 'search' ? data : data.items || []
        if (/quota|limit/i.test(JSON.stringify(data.error))) {
          if (!explicitKey && i < pool.length - 1) {
            activeKeyIdx = (activeKeyIdx + 1) % keys.length
            continue
          }
          throw Error('Google API quota exceeded. Check Google Cloud Console.')
        }
        throw Error('API key rejected. Check YouTube Data API v3 status and key restrictions. (' + r.status + ')')
      } catch (e) {
        if (!r) {
          const code = e.cause?.code || e.name
          if (['EACCES', 'EPERM'].includes(code))
            throw Error('Google API access was blocked in this session. Start the server from terminal with node server.mjs. (' + code + ')')
          if (['ENOTFOUND', 'EAI_AGAIN'].includes(code))
            throw Error('Could not resolve Google API host. Check your DNS connection.')
          if (['TimeoutError', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT'].includes(code))
            throw Error('Google API connection timed out. Try again.')
          throw Error('Could not connect to Google API (' + code + ').')
        }
        throw e
      }
    }
    throw Error('Connect an API key first.')
  }

  async function videos(ids) {
    if (!ids.length) return []
    const items = await yt('videos', {
      part: 'snippet,statistics,contentDetails,paidProductPlacementDetails',
      id: ids.join(',')
    })
    return items
      .filter(x => x.snippet.liveBroadcastContent === 'none' && x.statistics?.viewCount != null)
      .map(({ id, snippet: s, statistics: a, contentDetails: c, paidProductPlacementDetails: paid }) => ({
        id,
        paid: paid?.hasPaidProductPlacement === true,
        audio: s.defaultAudioLanguage || s.defaultLanguage,
        promo: /\b(?:dm to order|shop our collection|add to cart|buy this product|order yours|order via whatsapp|sepete ekle|sipariş ver|ürünü satın al)\b|#(?:ad|sponsored|reklam|işbirliği|werbung|publicidad|publi)(?![\p{L}\d])|\b(?:sponsored by|paid partnership|paid promotion|use (?:my |the )?(?:promo |discount )?code|shop now|buy now|order now|indirim kodu|hemen satın al|jetzt kaufen|compra ahora|achetez maintenant|compre agora)\b|유료광고|提供[:：]/iu.test(s.description || ''),
        desc: (s.description || '').trim().slice(0, 4000),
        tagList: Array.isArray(s.tags) ? s.tags.slice(0, 50) : [],
        tags: (s.tags || []).join(' ').toLowerCase().slice(0, 260),
        title: s.title,
        ch: s.channelTitle,
        cid: s.channelId,
        date: s.publishedAt,
        cat: s.categoryId,
        sec: duration(c.duration),
        views: +a.viewCount,
        likes: a.likeCount ?? null,
        comments: a.commentCount ?? null
      }))
  }

  return { getKeys, setKeys, limit, yt, videos }
}
