'use client'

import { useEffect, useRef } from 'react'
import { ColorType, CrosshairMode, createChart } from 'lightweight-charts'

export default function Chart({ data }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current || !data?.length) return
    const chart = createChart(ref.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#9a8d7c', fontFamily: 'IBM Plex Mono, monospace' },
      grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.08)' },
      timeScale: { borderColor: 'rgba(255,255,255,0.08)', timeVisible: true, secondsVisible: false },
    })

    const candles = chart.addCandlestickSeries({
      upColor: '#3ddc97',
      downColor: '#ff5d5d',
      borderUpColor: '#3ddc97',
      borderDownColor: '#ff5d5d',
      wickUpColor: '#3ddc97',
      wickDownColor: '#ff5d5d',
    })
    candles.setData(data.map((d) => ({ time: d.time, open: d.open, high: d.high, low: d.low, close: d.close })))

    const volume = chart.addHistogramSeries({ priceFormat: { type: 'volume' }, priceScaleId: 'vol' })
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })
    volume.setData(data.map((d) => ({
      time: d.time,
      value: d.volume,
      color: d.close >= d.open ? 'rgba(61,220,151,0.4)' : 'rgba(255,93,93,0.4)',
    })))

    chart.timeScale().fitContent()
    return () => chart.remove()
  }, [data])

  return <div ref={ref} className="chart" />
}