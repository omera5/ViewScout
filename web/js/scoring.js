export const ratio = v => (v.subs ? v.views / v.subs : 0)
export const velocityOf = v => v.views / Math.max(0.25, (Date.now() - Date.parse(v.date || Date.now())) / 86400000)
export const likeRateOf = v => (v.likes != null && v.views > 0 ? v.likes / v.views : null)

export const scoreOf = v => {
  if (!v.subs) return null
  const x = Math.log10(ratio(v) + 1) + Math.log10(velocityOf(v) / 1000 + 1) * 0.45
  const base = (500 * x) / (x + 1.35)
  const lr = likeRateOf(v)
  const likeFactor = lr == null ? 0.85 : Math.min(1.18, Math.max(0.28, Math.pow(lr / 0.035, 0.45)))
  return Math.min(499, Math.max(10, Math.round(base * likeFactor)))
}

export const scoreColor = s =>
  s >= 380 ? { bg: '#16A34A', fg: '#fff' } :
  s >= 290 ? { bg: '#22C55E', fg: '#fff' } :
  s >= 210 ? { bg: '#84CC16', fg: '#131C2E' } :
  s >= 130 ? { bg: '#F59E0B', fg: '#131C2E' } :
  { bg: '#EF4444', fg: '#fff' }

export function hitTier(x, subs) {
  const xs = scoreOf({ ...x, subs })
  const likes = x.likes || 0
  if ((xs != null && xs >= 280) || (xs != null && xs >= 210 && (x.views >= 500000 || likes >= 15000))) return 'HIT+'
  if ((xs != null && xs >= 140) || (x.views >= 100000 && likes >= 2000)) return 'HIT'
  return ''
}

export function salesPost(v) {
  const title = (v.title || '').normalize('NFKC').toLowerCase().replaceAll('\u0307', '')
  const channel = (v.ch || '').normalize('NFKC').toLowerCase()
  const selling = /\b(link (?:is )?in (?:my |our |the )?bio|shop the|order yours|available now|add to cart|free shipping|wholesale|flash sale|tiktok shop|amazon finds|amazon must haves|dm (?:us )?(?:for price|to order)|discount code|sale ends|buy yours|best deals|limited offer|link en (?:la )?bio|compra ya|link na bio|jetzt bestellen|lien en bio|sipariş ver|ücretsiz kargo|sepete ekle|stoklarla sınırlı|indirimde|bio.?da link|link bio.?da|kampanya|fırsat ürünleri)\b|#(?:shopnow|aliexpress|temufinds|dropshipping|tiktokshop|amazonfinds|trendyol|hepsiburada|productlink)|(?:₺|\$|€)\s*\d+.{0,25}(?:off|sale|only|deal)/i
  const shop = /\b(?:supermarket|megastore|hypermarket|wholesale|outlet|mağazası|boutique|shop|retail|ecommerce|trendyol|hepsiburada|walmart|migros|carrefour|a101|lidl|kaufland|aldi|amazon deals)\b|(?:shop|store) (?:usa|uk|tr)$/
  return v.storefront || selling.test(title) || shop.test(channel)
}

export function formatOf(v) {
  const title = v.title.normalize('NFKC').toLowerCase().replaceAll('\u0307', '')
  const text = title + ' ' + (v.tags || '') + ' ' + v.ch.toLowerCase()
  const tutorial = /\b(how to edit|edit tutorial|edit nasıl|editing tutorial)\b/.test(title)
  const hook = /\b(why|how|what if|what happens|what is|did you know|ever wondered|nobody knows|secret|hidden|mystery|truth|explained|reason|never knew|the real|real story|true story|story behind|neden|niçin|nasıl|biliyor mu|biliyor muydun|olursa|olurdu|ne olur|gizli|sırrı|gerçek|hikaye|hikâye|anlatıyor|sabías|por qué|cómo|wusstest|warum|erklärt|comment ça|pourquoi|saviez|você sabia|como funciona|lo sapevi|perché|wist je|hoe werkt|tahukah|kisah|czy wiesz|jak działa)|解説|なぜ|仕組み|理由|이유|설명|هل تعلم|كيف|ماذا لو/u.test(title)
  const film = /fan[ ._-]?edits?\b|#amv\b|#fmv\b|#movieclips?|#filmsahnesi|#dizisahnesi|#kdramaedit|#animeedit|#seriesedit|#filmedit|(?:movie|cinematic|cinema|film|dizi|series|serie|drama|sinematik|película|serien|serial|série)[\s._-]*(?:scene|clip|sahne|edit)|edit[\s._-]*(?:de[\s._-]*)?(?:series|dizi|cinematic|drama|sinematik|serie|serial)|ドラマ 編集|드라마 편집|movie.?edit|film.?edit|cinematic.?edit|dizi.?edit|series.?edit|edit.?film|edit.?movie|edit.?série|drama.?edit|edit.?película|영화 편집|映画 編集|اديت افلام|تصميم مسلسلات/.test(text)
  const edit = /#edit(s)?\b|\bedit(s)?\b|#amv\b/.test(text)
  const cinema = v.filmSearch || String(v.cat) === '1' || /movie|cinema|film|dizi|series|scene|#actor|#marvel|#netflix|#dccomics|#anime|película|فیلم|영화|映画/.test(text)
  if (!tutorial && (film || (edit && cinema))) return 'film'
  if (/factory|canning line|full process|manufacturing process|production line|factory tour|#howitsmade|#unboxing|#shopping|product demo|kitchen gadgets|#haul\b|企业广告|企業cm|pırlantanın|gift box|#productshowcase|#amazonfinds/.test(title)) return 'other'
  if (hook) return 'hook'
  if (edit && !tutorial) return 'other'
  if (tutorial || /facts?\b|#bilgi|bilgiler|tarih|tarihi|belgesel|anlatım|hikayesi|storytime|documentary|history|science|geography|evolution of|breakdown|experiment|behind the scenes|animated map|map animation|countryballs|craziest|insane|weirdest|strangest|terrifying|mind blowing|unbelievable|scariest|genius|actually|imagine|survived|happened|invented|discovered|ilginç|şaşırtıcı|inanılmaz|korkunç|detay|curiosidad|historia|histoire|geschichte|curiosità|curiosidades|história|verhaal|fakta|雑学|지식|معلومات|ciekawostki/.test(text)) return 'story'
  if (/[?？؟]/.test(title) && !/\b(vs|better|which one|satisfying)\b/.test(title)) return 'hook'
  return 'other'
}

export function creatorFeed(list) {
  const seen = new Set()
  return list.filter(v => {
    const channel = v.cid || v.ch
    if (seen.has(channel)) return false
    seen.add(channel)
    return true
  })
}

export function excludeDiscovery(v) {
  if (formatOf(v) === 'film') return 'excluded-edit'
  if (salesPost(v)) return 'store'
  const text = (v.title + ' ' + v.ch).normalize('NFKC').toLowerCase().replaceAll('\u0307', '')
  if (!(v.sec > 0 && v.sec <= 180)) return 'duration'
  if (String(v.cat) === '10' || /vevo\b| - topic$|\b(music|müzik|muzik|lyrics?|lyric video|remix|karaoke|soundtrack|videoclip|şarkı|audio oficial|official audio|full album|concert|konser|música|musique|musik|mv)\b|뮤직비디오|ミュージックビデオ/.test(text)) return 'music'
  if (/official|offical|oficial|officiel|ufficiale|offiziell|resmi kanal|resmî kanal|公式|공식|#reklam|#işbirliği|\b(advert|sponsored|sponsorlu|reklam|tanıtım filmi|paid partnership|brand film|promo video|tv spot|tvc|advertising campaign)\b/.test(text)) return 'promo'
  if (/^(IN|PK|BD|NP|LK|EG|SA|AE|IQ|SY|JO|LB|MA|DZ|TN|LY|YE|OM|KW|QA|BH|SD|PS)$/.test(v.country) || /^(hi|bn|ta|te|ur|mr|gu|kn|ml|pa|ne|si|or|as|ar)(-|$)/i.test(v.audio || '')) return 'region'
  if (/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\u0900-\u0dff]|🇮🇳|🇵🇰|🇧🇩|🇱🇰|🇳🇵|\b(india|indian|hindi|hindistan|bharat|pakistan|bangladesh|bollywood|tamil|telugu|punjabi|kaise|bante hain)\b/.test(text)) return 'region'
  if (v.paid || v.promo || /#(ad|ads|sponsored|reklam|işbirliği|werbung|publicidad|publi)\b|\b(tvc|advertisement|commercial|paid promotion|official ad|reklam filmi|sponsored by|buy now|shop now|order now|download now|promo code|indirim kodu|hemen satın al|jetzt kaufen|compra ahora|achetez maintenant)\b/.test(text)) return 'promo'
  if (v.views >= 100000 && v.likes != null && v.likes / v.views < 0.0002 && (v.comments == null || v.comments / v.views < 0.00001)) return 'promo'
  return ''
}
