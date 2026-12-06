export const revalidate = 300

function decode(value = '') {
  return value
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#8217;/g, "'")
    .replace(/<[^>]+>/g, '')
    .trim()
}

function fromRss(xml, source) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 10).map((match) => {
    const block = match[1]
    const title = decode((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '')
    const link = decode((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '')
    const date = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || ''
    return { title, link, source, published: date ? Date.parse(date) : 0 }
  }).filter((item) => item.title && item.link)
}

export async function GET() {
  const items = []

  try {
    const rss = await fetch('https://bitcoinmagazine.com/feed', { next: { revalidate: 300 } })
    if (rss.ok) items.push(...fromRss(await rss.text(), 'Bitcoin Magazine'))
  } catch {}

  try {
    const json = await fetch('https://min-api.cryptocompare.com/data/v2/news/?lang=EN&categories=BTC', {
      next: { revalidate: 300 },
    }).then((res) => res.json())
    for (const row of json.Data || []) {
      items.push({
        title: row.title,
        link: row.url,
        source: row.source_info?.name || row.source || 'CryptoCompare',
        published: (row.published_on || 0) * 1000,
      })
    }
  } catch {}

  const seen = new Set()
  const news = items
    .filter((item) => {
      const key = item.title.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => b.published - a.published)
    .slice(0, 24)

  return Response.json({ news })
}