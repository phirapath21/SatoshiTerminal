'use client'

import { useEffect, useMemo, useState } from 'react'
import Chart from './Chart'

const INTERVALS = ['15m', '1h', '6h', '1d', '1w']
const FNG_TH = {
  'Extreme Fear': 'กลัวสุดขีด',
  Fear: 'กลัว',
  Neutral: 'กลาง',
  Greed: 'โลภ',
  'Extreme Greed': 'โลภสุดขีด',
}
const TX = { '1→1': 110, '1→2': 141, '2→2': 178 }

function n(value, digits = 0) {
  if (value == null || Number.isNaN(Number(value))) return '—'
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })
}
function sma(values, period) {
  if (values.length < period) return null
  return values.slice(-period).reduce((sum, v) => sum + v, 0) / period
}
function rsi(closes, period = 14) {
  if (closes.length <= period) return null
  let gain = 0
  let loss = 0
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1]
    if (diff >= 0) gain += diff
    else loss -= diff
  }
  gain /= period
  loss /= period
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1]
    gain = (gain * (period - 1) + Math.max(diff, 0)) / period
    loss = (loss * (period - 1) + Math.max(-diff, 0)) / period
  }
  if (!loss) return 100
  return 100 - 100 / (1 + gain / loss)
}
function toWeeks(daily) {
  const buckets = new Map()
  for (const candle of daily) {
    const date = new Date(candle.time * 1000)
    const mondayOffset = (date.getUTCDay() + 6) % 7
    const monday = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - mondayOffset) / 1000
    const prev = buckets.get(monday)
    if (!prev) buckets.set(monday, { ...candle, time: monday })
    else {
      prev.high = Math.max(prev.high, candle.high)
      prev.low = Math.min(prev.low, candle.low)
      prev.close = candle.close
      prev.volume += candle.volume
    }
  }
  return [...buckets.values()]
}

export default function Terminal() {
  const [dash, setDash] = useState(null)
  const [daily, setDaily] = useState([])
  const [candles, setCandles] = useState([])
  const [interval, setInterval] = useState('1d')
  const [news, setNews] = useState([])
  const [error, setError] = useState('')
  const [now, setNow] = useState(null)
  const [tab, setTab] = useState('signal')
  const [conv, setConv] = useState('0.01')
  const [unit, setUnit] = useState('btc')
  const [txSize, setTxSize] = useState('1→1')
  const [customVb, setCustomVb] = useState('110')
  const [goal, setGoal] = useState('1')
  const [have, setHave] = useState('0')
  const [monthly, setMonthly] = useState('500')

  async function loadDashboard() {
    const res = await fetch('/api/dashboard')
    if (!res.ok) throw new Error('โหลดข้อมูลตลาดไม่สำเร็จ')
    setDash(await res.json())
  }
  async function loadCandles(next = '1d') {
    const query = next === '1w' ? '1d' : next
    const res = await fetch(`/api/candles?interval=${query}`)
    const json = await res.json()
    if (query === '1d') setDaily(json.candles || [])
    setCandles(next === '1w' ? toWeeks(json.candles || []) : json.candles || [])
  }

  useEffect(() => {
    let alive = true
    Promise.all([loadDashboard(), loadCandles('1d'), fetch('/api/news').then((r) => r.json())])
      .then(([, , newsJson]) => alive && setNews(newsJson.news || []))
      .catch((err) => alive && setError(err.message))
    const clock = setInterval(() => setNow(new Date()), 1000)
    const poll = setInterval(() => loadDashboard().catch(() => {}), 30000)
    setNow(new Date())
    return () => { alive = false; clearInterval(clock); clearInterval(poll) }
  }, [])

  async function changeInterval(next) {
    setInterval(next)
    setError('')
    try { await loadCandles(next) } catch { setError('โหลดกราฟไม่สำเร็จ') }
  }

  const closes = daily.map((c) => c.close)
  const ma50 = sma(closes, 50)
  const ma200 = sma(closes, 200)
  const price = dash?.price || closes.at(-1) || 0
  const mayer = ma200 ? price / ma200 : null
  const rsi14 = rsi(closes)
  const blocksLeft = dash?.height ? Math.max(1050000 - dash.height, 0) : null
  const halving = blocksLeft != null ? new Date(Date.now() + blocksLeft * 600 * 1000) : null
  const thbRate = dash?.thb || 0

  const converted = useMemo(() => {
    const value = Number(conv)
    if (!value || !price) return null
    const btc = unit === 'btc' ? value : unit === 'sats' ? value / 1e8 : unit === 'usd' ? value / price : value / (price * thbRate)
    return { btc, sats: btc * 1e8, usd: btc * price, thb: btc * price * thbRate }
  }, [conv, unit, price, thbRate])

  const vb = txSize === 'custom' ? Number(customVb) : TX[txSize]
  const months = price && Number(monthly) > 0 ? Math.max(((Number(goal) - Number(have)) * price) / Number(monthly), 0) : null

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <h1>SATOSHI <span>TERMINAL</span></h1>
          <p className="mono">BTC-USD · PUBLIC DATA · NOT FINANCIAL ADVICE</p>
        </div>
        <div className="price-block">
          <strong className="mono">${n(price, 2)}</strong>
          <div className={`mono chg ${dash?.change >= 0 ? 'up' : 'down'}`}>
            {dash?.change == null ? '—' : `${dash.change >= 0 ? '+' : ''}${dash.change.toFixed(2)}%`} 24 ชม.
            {' · '}{now ? now.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''} ICT
          </div>
        </div>
      </header>

      {error && <div className="err">{error}</div>}

      <section className="stats">
        <div className="stat"><label>High 24h</label><b className="mono">${n(dash?.high, 0)}</b></div>
        <div className="stat"><label>Low 24h</label><b className="mono">${n(dash?.low, 0)}</b></div>
        <div className="stat"><label>Dominance</label><b className="mono">{n(dash?.dominance, 1)}%</b></div>
        <div className="stat"><label>Hashrate</label><b className="mono">{n(dash?.hashrateEh, 0)} EH/s</b></div>
        <div className="stat"><label>Block</label><b className="mono">{n(dash?.height)}</b></div>
        <div className="stat"><label>ถึง Halving</label><b className="mono">{n(blocksLeft)} blk</b></div>
      </section>

      <section className="desk">
        <div className="stack">
          <div className="panel">
            <div className="panel-h">
              <h2>กราฟ BTC-USD</h2>
              <div className="seg">
                {INTERVALS.map((item) => (
                  <button key={item} className={item === interval ? 'on' : ''} onClick={() => changeInterval(item)}>{item}</button>
                ))}
              </div>
            </div>
            <div className="chart-wrap">{candles.length > 0 && <Chart data={candles} />}</div>
          </div>

          <div className="panel">
            <div className="panel-h"><h2>ข่าว Bitcoin</h2><span>{news.length} เรื่อง</span></div>
            <div className="news">
              {news.map((item) => (
                <a key={item.link} href={item.link} target="_blank" rel="noreferrer">
                  <div>
                    <div className="src">{item.source}</div>
                    <time className="mono">{item.published ? new Date(item.published).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</time>
                  </div>
                  <b>{item.title}</b>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="panel">
            <div className="panel-h"><h2>สภาพตลาด</h2><span>on-chain + macro</span></div>
            <div className="metrics">
              <div className="gauge" style={{ background: `conic-gradient(${(dash?.fng || 0) < 45 ? '#ff5d5d' : (dash?.fng || 0) > 55 ? '#3ddc97' : '#e7c14a'} ${(dash?.fng || 0) * 3.6}deg, #2a241c 0)` }}>
                <div className="gauge-inner"><b className="mono">{dash?.fng ?? '—'}</b><span>F&G</span></div>
              </div>
              <div className="metric-list">
                <div className="row"><span>Fear & Greed</span><b>{FNG_TH[dash?.fngLabel] || dash?.fngLabel || '—'}</b></div>
                <div className="row"><span>Funding 8h</span><b className={`mono ${(dash?.funding || 0) >= 0 ? 'up' : 'down'}`}>{dash?.funding == null ? '—' : `${dash.funding.toFixed(4)}%`}</b></div>
                <div className="row"><span>ปรับ Difficulty</span><b className={`mono ${(dash?.diffPct || 0) >= 0 ? 'up' : 'down'}`}>{dash?.diffPct == null ? '—' : `${dash.diffPct > 0 ? '+' : ''}${dash.diffPct.toFixed(2)}%`}</b></div>
                <div className="row"><span>บล็อกที่เหลือถึง retarget</span><b className="mono">{n(dash?.retargetBlocks)}</b></div>
                <div className="bar"><i style={{ width: `${Math.min(Math.max(100 - ((dash?.retargetBlocks || 2016) / 2016) * 100, 0), 100)}%` }} /></div>
              </div>
            </div>
            <div className="metric-list" style={{ marginTop: 12 }}>
              <div className="row"><span>ค่าโอนเร็วสุด</span><b className="mono">{dash?.fees?.fastestFee ?? '—'} sat/vB</b></div>
              <div className="row"><span>ครึ่งชั่วโมง / ชั่วโมง</span><b className="mono">{dash?.fees?.halfHourFee ?? '—'} / {dash?.fees?.hourFee ?? '—'}</b></div>
              <div className="row"><span>Halving ครั้งถัดไป ~บล็อก 1,050,000</span><b className="mono">{halving ? halving.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'short' }) : '—'}</b></div>
              <div className="row"><span>1 BTC</span><b className="mono">{thbRate ? `฿${n(price * thbRate, 0)}` : '—'}</b></div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-h">
              <h2>เครื่องมือ</h2>
              <div className="seg">
                {[['signal', 'สัญญาณ'], ['convert', 'แปลงหน่วย'], ['fee', 'ค่าโอน'], ['plan', 'สะสม']].map(([id, label]) => (
                  <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
                ))}
              </div>
            </div>

            {tab === 'signal' && (
              <div className="metric-list">
                <div className="row"><span>RSI 14 รายวัน</span><b className="mono">{rsi14 == null ? '—' : rsi14.toFixed(1)} {rsi14 > 70 ? '· ร้อน' : rsi14 < 30 ? '· เย็น' : '· กลาง'}</b></div>
                <div className="row"><span>MA50</span><b className="mono">${n(ma50, 0)} ({ma50 ? `${((price / ma50 - 1) * 100).toFixed(1)}%` : '—'})</b></div>
                <div className="row"><span>MA200</span><b className="mono">${n(ma200, 0)} ({ma200 ? `${((price / ma200 - 1) * 100).toFixed(1)}%` : '—'})</b></div>
                <div className="row"><span>Mayer Multiple</span><b className="mono">{mayer ? mayer.toFixed(2) : '—'}</b></div>
                <p className="callout">Mayer = ราคา / MA200 รอบที่ผ่านมาโซนต่ำกว่าประมาณ 0.8 มักถูกพูดถึงว่าถูก และเหนือ 2.4 ว่าแพง เป็นเครื่องมือดูวัฏจักร ไม่ใช่สัญญาณซื้อขาย</p>
              </div>
            )}

            {tab === 'convert' && (
              <div className="tools">
                <div className="grid-2">
                  <label className="field">จำนวน<input className="mono" value={conv} onChange={(e) => setConv(e.target.value)} /></label>
                  <label className="field">หน่วย
                    <select value={unit} onChange={(e) => setUnit(e.target.value)}>
                      <option value="btc">BTC</option>
                      <option value="sats">sats</option>
                      <option value="usd">USD</option>
                      <option value="thb">THB</option>
                    </select>
                  </label>
                </div>
                {converted && (
                  <div className="result mono">
                    <div className="row"><span>BTC</span><b>{converted.btc.toFixed(8)}</b></div>
                    <div className="row"><span>sats</span><b>{n(converted.sats)}</b></div>
                    <div className="row"><span>USD</span><b>${n(converted.usd, 2)}</b></div>
                    <div className="row"><span>THB</span><b>฿{n(converted.thb, 2)}</b></div>
                  </div>
                )}
              </div>
            )}

            {tab === 'fee' && (
              <div className="tools">
                <div className="grid-2">
                  <label className="field">ขนาดธุรกรรม
                    <select value={txSize} onChange={(e) => setTxSize(e.target.value)}>
                      <option value="1→1">Native SegWit 1→1</option>
                      <option value="1→2">1→2</option>
                      <option value="2→2">2→2</option>
                      <option value="custom">กำหนด vB เอง</option>
                    </select>
                  </label>
                  <label className="field">vB<input className="mono" value={txSize === 'custom' ? customVb : vb} disabled={txSize !== 'custom'} onChange={(e) => setCustomVb(e.target.value)} /></label>
                </div>
                <div className="result">
                  {[['เร็วสุด', dash?.fees?.fastestFee], ['30 นาที', dash?.fees?.halfHourFee], ['1 ชั่วโมง', dash?.fees?.hourFee], ['ประหยัด', dash?.fees?.economyFee]].map(([label, rate]) => {
                    const sats = (rate || 0) * (vb || 0)
                    return <div className="row" key={label}><span>{label} · {rate || '—'} sat/vB</span><b className="mono">{n(sats)} sats · ${price ? n((sats / 1e8) * price, 2) : '—'}</b></div>
                  })}
                </div>
              </div>
            )}

            {tab === 'plan' && (
              <div className="tools">
                <div className="grid-2">
                  <label className="field">เป้าหมาย BTC<input className="mono" value={goal} onChange={(e) => setGoal(e.target.value)} /></label>
                  <label className="field">มีอยู่แล้ว<input className="mono" value={have} onChange={(e) => setHave(e.target.value)} /></label>
                  <label className="field">ซื้อต่อเดือน (USD)<input className="mono" value={monthly} onChange={(e) => setMonthly(e.target.value)} /></label>
                </div>
                <div className="result mono">
                  <div className="row"><span>ต้องซื้อเพิ่ม</span><b>{Math.max(Number(goal) - Number(have), 0).toFixed(4)} BTC</b></div>
                  <div className="row"><span>ใช้เวลาถ้าราคาคงที่</span><b>{months == null ? '—' : `${months.toFixed(1)} เดือน`}</b></div>
                  <div className="row"><span>เงินรวมโดยประมาณ</span><b>${n(Math.max(Number(goal) - Number(have), 0) * price, 0)}</b></div>
                </div>
                <p className="callout">คำนวณที่ราคาปัจจุบันแบบราคาคงที่ ใช้วางแผนจำนวนเงิน ไม่ได้พยากรณ์ราคา</p>
              </div>
            )}
          </div>
        </div>
      </section>
      <p className="footer">ข้อมูลจาก Coinbase, mempool.space, Alternative.me, CoinGecko, Bybit, Frankfurter, Bitcoin Magazine และ CryptoCompare อาจหน่วงหรือขาดบางส่วนถ้าแหล่งข้อมูลล่ม ราคาเป็นดอลลาร์สหรัฐ ไม่ใช่คำแนะนำการลงทุน</p>
    </main>
  )
}