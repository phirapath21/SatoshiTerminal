const GRAN = { '15m': 900, '1h': 3600, '6h': 21600, '1d': 86400 }

export async function GET(request) {
  const interval = new URL(request.url).searchParams.get('interval') || '1d'
  const gran = GRAN[interval] || GRAN['1d']
  const end = new Date()
  const start = new Date(end.getTime() - gran * 300 * 1000)
  const url = `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=${gran}&start=${start.toISOString()}&end=${end.toISOString()}`

  const res = await fetch(url, { next: { revalidate: 60 }, headers: { 'user-agent': 'satoshi-terminal' } })
  if (!res.ok) return Response.json({ error: 'candle fetch failed' }, { status: 502 })
  const rows = await res.json()
  if (!Array.isArray(rows)) return Response.json({ error: 'unexpected candle payload' }, { status: 502 })

  const candles = rows
    .map(([time, low, high, open, close, volume]) => ({
      time: Number(time),
      open: Number(open),
      high: Number(high),
      low: Number(low),
      close: Number(close),
      volume: Number(volume),
    }))
    .filter((c) => c.time && c.close)
    .sort((a, b) => a.time - b.time)

  const deduped = []
  for (const candle of candles) {
    const prev = deduped[deduped.length - 1]
    if (prev && prev.time === candle.time) deduped[deduped.length - 1] = candle
    else deduped.push(candle)
  }

  return Response.json({ interval, candles: deduped })
}