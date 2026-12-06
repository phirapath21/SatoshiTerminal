export const revalidate = 30

async function grab(url, asText = false) {
  const res = await fetch(url, {
    headers: { accept: 'application/json,text/plain', 'user-agent': 'satoshi-terminal' },
    next: { revalidate: 30 },
  })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return asText ? res.text() : res.json()
}

export async function GET() {
  const jobs = {
    stats: grab('https://api.exchange.coinbase.com/products/BTC-USD/stats'),
    fng: grab('https://api.alternative.me/fng/?limit=1'),
    fees: grab('https://mempool.space/api/v1/fees/recommended'),
    height: grab('https://mempool.space/api/blocks/tip/height', true),
    diff: grab('https://mempool.space/api/v1/difficulty-adjustment'),
    hash: grab('https://mempool.space/api/v1/mining/hashrate/3d'),
    global: grab('https://api.coingecko.com/api/v3/global'),
    fx: grab('https://api.frankfurter.app/latest?from=USD&to=THB'),
    funding: grab('https://api.bybit.com/v5/market/tickers?category=linear&symbol=BTCUSDT'),
  }

  const entries = await Promise.all(
    Object.entries(jobs).map(async ([key, promise]) => {
      try {
        return [key, await promise]
      } catch (error) {
        return [key, { error: error.message }]
      }
    })
  )
  const raw = Object.fromEntries(entries)
  const stats = raw.stats?.last ? raw.stats : {}
  const last = Number(stats.last || 0)
  const open = Number(stats.open || 0)
  const change = open ? ((last - open) / open) * 100 : null
  const fngItem = raw.fng?.data?.[0] || {}
  const changeRaw = Number(raw.diff?.difficultyChange)
  const diffPct = Number.isFinite(changeRaw) ? (Math.abs(changeRaw) <= 1.5 ? changeRaw * 100 : changeRaw) : null
  const hash = Number(raw.hash?.currentHashrate || 0)
  const funding = Number(raw.funding?.result?.list?.[0]?.fundingRate)

  return Response.json({
    price: last || null,
    open,
    high: Number(stats.high || 0) || null,
    low: Number(stats.low || 0) || null,
    volume: Number(stats.volume || 0) || null,
    change,
    fng: fngItem.value ? Number(fngItem.value) : null,
    fngLabel: fngItem.value_classification || null,
    fees: raw.fees?.fastestFee ? raw.fees : null,
    height: Number(raw.height) || null,
    diffPct,
    retargetBlocks: raw.diff?.remainingBlocks ?? null,
    retargetAt: raw.diff?.estimatedRetargetDate ?? null,
    hashrateEh: hash ? hash / 1e18 : null,
    difficulty: Number(raw.hash?.currentDifficulty || 0) || null,
    dominance: raw.global?.data?.market_cap_percentage?.btc ?? null,
    thb: raw.fx?.rates?.THB ?? null,
    funding: Number.isFinite(funding) ? funding * 100 : null,
    updatedAt: Date.now(),
  })
}