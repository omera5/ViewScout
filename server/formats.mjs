const queries = {
    tr: ['biliyor muydun', 'nasıl çalışır', 'gerçek hikayesi', 'neden böyle'],
    en: ['did you know #shorts', 'what if #shorts', 'how it works #shorts', 'the true story #shorts', 'why does #shorts', 'facts you didnt know #shorts', 'secret behind #shorts', 'explained #shorts'],
    es: ['sabías que', 'cómo funciona', 'la historia real', 'qué pasaría si'],
    de: ['wusstest du', 'einfach erklärt', 'die wahre Geschichte', 'was wäre wenn'],
    fr: ['le savais-tu', 'comment ça marche', 'la vraie histoire', 'que se passerait-il'],
    pt: ['você sabia', 'como funciona', 'a verdadeira história', 'o que aconteceria'],
    ko: ['알고 계셨나요', '원리 설명', '실화 이야기', '만약에'],
    ja: ['知ってた', '仕組み 解説', '実話 解説', 'もしも'],
    it: ['lo sapevi', 'come funziona', 'la vera storia', 'cosa succederebbe'],
    nl: ['wist je dat', 'hoe werkt', 'het echte verhaal', 'wat als'],
    id: ['tahukah kamu', 'cara kerja', 'kisah nyata', 'bagaimana jika'],
    pl: ['czy wiesz', 'jak działa', 'prawdziwa historia', 'co by było gdyby']
}
export const validFocus = f => ['story', 'all'].includes(f)
export function plan(c, i, plans, languages, step) {
    const focus = validFocus(c.focus) ? c.focus : 'story'
    const others = languages.filter(l => l !== 'en' && l !== 'tr')
    if (languages.includes('tr')) others.push('tr')
    const order = others.flatMap(l => ['en', l])
    const lang = c.lang || order[i % order.length]
    const options = queries[lang]
    const target = focus === 'story' ? options[step % options.length] : ''
    const q = c.q || target
    return { focus, lang, q, cat: c.cat || (q ? '' : plans[i % plans.length]) }
}

