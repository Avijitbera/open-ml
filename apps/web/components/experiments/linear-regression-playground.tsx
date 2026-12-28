"use client"

import * as React from "react"
import { Pause, Play, RotateCcw, StepForward } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"

interface Point {
  x: number
  y: number
}

const INITIAL_POINTS: Point[] = [
  { x: 1.0, y: 2.3 },
  { x: 2.0, y: 3.1 },
  { x: 2.8, y: 4.5 },
  { x: 4.0, y: 5.2 },
  { x: 5.1, y: 6.4 },
  { x: 6.2, y: 7.0 },
  { x: 7.5, y: 8.6 },
  { x: 8.6, y: 9.1 },
]

const W = 520
const H = 300
const PAD = 36
const X_MAX = 10
const Y_MAX = 12

const toSvgX = (x: number) => PAD + (x / X_MAX) * (W - PAD * 2)
const toSvgY = (y: number) => H - PAD - (y / Y_MAX) * (H - PAD * 2)
const fromSvgX = (sx: number) => ((sx - PAD) / (W - PAD * 2)) * X_MAX
const fromSvgY = (sy: number) => ((H - PAD - sy) / (H - PAD * 2)) * Y_MAX

function computeMSE(points: Point[], w: number, b: number): number {
  if (points.length === 0) return 0
  let sum = 0
  for (const p of points) {
    const err = w * p.x + b - p.y
    sum += err * err
  }
  return sum / points.length
}

function gradientStep(points: Point[], w: number, b: number, lr: number): { w: number; b: number } {
  const n = points.length
  if (n === 0) return { w, b }
  let dw = 0
  let db = 0
  for (const p of points) {
    const err = w * p.x + b - p.y
    dw += (2 / n) * err * p.x
    db += (2 / n) * err
  }
  return {
    w: Math.max(-2, Math.min(3, w - lr * dw)),
    b: Math.max(-4, Math.min(8, b - lr * db)),
  }
}

export function LinearRegressionPlayground() {
  const [points, setPoints] = React.useState<Point[]>(INITIAL_POINTS)
  const [w, setW] = React.useState(0.2)
  const [b, setB] = React.useState(1.0)
  const [lr, setLr] = React.useState(0.025)
  const [epoch, setEpoch] = React.useState(0)
  const [lossHistory, setLossHistory] = React.useState<number[]>(() => [
    computeMSE(INITIAL_POINTS, 0.2, 1.0),
  ])
  const [running, setRunning] = React.useState(false)
  const [showResiduals, setShowResiduals] = React.useState(true)

  const mse = React.useMemo(() => computeMSE(points, w, b), [points, w, b])

  const stepOnce = React.useCallback(() => {
    setW((prevW) => {
      const next = gradientStep(points, prevW, b, lr)
      setB(next.b)
      setEpoch((e) => e + 1)
      setLossHistory((hist) => [...hist.slice(-59), computeMSE(points, next.w, next.b)])
      return next.w
    })
  }, [points, b, lr])

  React.useEffect(() => {
    if (!running) return
    const timer = window.setInterval(stepOnce, 120)
    return () => window.clearInterval(timer)
  }, [running, stepOnce])

  function handleReset() {
    setRunning(false)
    setPoints(INITIAL_POINTS)
    setW(0.2)
    setB(1.0)
    setEpoch(0)
    setLossHistory([computeMSE(INITIAL_POINTS, 0.2, 1.0)])
  }

  function handleSvgClick(event: React.MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const sx = ((event.clientX - rect.left) / rect.width) * W
    const sy = ((event.clientY - rect.top) / rect.height) * H
    const x = Math.max(0.2, Math.min(X_MAX - 0.2, fromSvgX(sx)))
    const y = Math.max(0.2, Math.min(Y_MAX - 0.2, fromSvgY(sy)))
    setPoints((prev) => [...prev, { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) }])
  }

  const maxLoss = Math.max(...lossHistory, 1)
  const sparkPoints = lossHistory
    .map((val, idx) => {
      const x = lossHistory.length <= 1 ? 0 : (idx / (lossHistory.length - 1)) * 220
      const y = 52 - (val / maxLoss) * 46
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")

  return (
    <Card>
      <CardHeader>
        <CardTitle>Linear Regression &amp; Gradient Descent</CardTitle>
        <CardDescription>
          Click anywhere on the chart to add data points. Drag the sliders or run Gradient Descent
          to minimize Mean Squared Error (MSE).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Plot */}
          <div className="overflow-hidden rounded-xl border border-border bg-muted/20 p-2">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              onClick={handleSvgClick}
              className="h-auto w-full cursor-crosshair select-none"
              role="img"
              aria-label="Linear regression scatter plot"
            >
              {/* Grid */}
              {[0, 2, 4, 6, 8, 10].map((gx) => (
                <line
                  key={`gx-${gx}`}
                  x1={toSvgX(gx)}
                  y1={PAD}
                  x2={toSvgX(gx)}
                  y2={H - PAD}
                  className="stroke-border/60"
                  strokeWidth={1}
                />
              ))}
              {[0, 3, 6, 9, 12].map((gy) => (
                <line
                  key={`gy-${gy}`}
                  x1={PAD}
                  y1={toSvgY(gy)}
                  x2={W - PAD}
                  y2={toSvgY(gy)}
                  className="stroke-border/60"
                  strokeWidth={1}
                />
              ))}

              {/* Residual lines */}
              {showResiduals &&
                points.map((p, idx) => (
                  <line
                    key={`res-${idx}`}
                    x1={toSvgX(p.x)}
                    y1={toSvgY(p.y)}
                    x2={toSvgX(p.x)}
                    y2={toSvgY(w * p.x + b)}
                    className="stroke-rose-500/60"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                ))}

              {/* Fitted line */}
              <line
                x1={toSvgX(0)}
                y1={toSvgY(b)}
                x2={toSvgX(X_MAX)}
                y2={toSvgY(w * X_MAX + b)}
                className="stroke-indigo-500"
                strokeWidth={3}
                strokeLinecap="round"
              />

              {/* Points */}
              {points.map((p, idx) => (
                <circle
                  key={`pt-${idx}`}
                  cx={toSvgX(p.x)}
                  cy={toSvgY(p.y)}
                  r={5.5}
                  className="fill-teal-400 stroke-slate-900"
                  strokeWidth={1.5}
                />
              ))}
            </svg>
          </div>

          {/* Controls */}
          <div className="flex flex-col justify-between space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">MSE Loss</p>
                <p className="font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {mse.toFixed(3)}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-xs text-muted-foreground">Epoch</p>
                <p className="font-mono text-2xl font-bold">{epoch}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor="lr-w">Weight (slope w)</Label>
                  <span className="font-mono text-muted-foreground">{w.toFixed(2)}</span>
                </div>
                <input
                  id="lr-w"
                  type="range"
                  min={-1}
                  max={2.5}
                  step={0.01}
                  value={w}
                  onChange={(e) => {
                    setRunning(false)
                    setW(Number(e.target.value))
                  }}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor="lr-b">Bias (intercept b)</Label>
                  <span className="font-mono text-muted-foreground">{b.toFixed(2)}</span>
                </div>
                <input
                  id="lr-b"
                  type="range"
                  min={-3}
                  max={7}
                  step={0.05}
                  value={b}
                  onChange={(e) => {
                    setRunning(false)
                    setB(Number(e.target.value))
                  }}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor="lr-rate">Learning rate (α)</Label>
                  <span className="font-mono text-muted-foreground">{lr.toFixed(3)}</span>
                </div>
                <input
                  id="lr-rate"
                  type="range"
                  min={0.005}
                  max={0.04}
                  step={0.005}
                  value={lr}
                  onChange={(e) => setLr(Number(e.target.value))}
                  className="w-full accent-teal-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={showResiduals}
                  onChange={(e) => setShowResiduals(e.target.checked)}
                  className="accent-rose-500"
                />
                Show residual error lines
              </label>
            </div>

            {/* Loss sparkline */}
            <div className="rounded-lg border border-border bg-muted/20 p-2.5">
              <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                Loss over steps
              </p>
              <svg viewBox="0 0 220 56" className="h-14 w-full">
                <polyline
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth={2}
                  points={sparkPoints}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => setRunning((prev) => !prev)}
                className="bg-indigo-600 text-white hover:bg-indigo-500"
              >
                {running ? <Pause className="size-4" /> : <Play className="size-4" />}
                {running ? "Pause" : "Train"}
              </Button>
              <Button variant="outline" size="sm" onClick={stepOnce} disabled={running}>
                <StepForward className="size-4" />
                Step
              </Button>
              <Button variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw className="size-4" />
                Reset
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
