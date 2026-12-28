"use client"

import * as React from "react"
import { Pause, Play, RotateCcw, StepForward } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"

interface LabeledPoint {
  x: number
  y: number
  label: 0 | 1
}

const INITIAL_POINTS: LabeledPoint[] = [
  { x: -2.5, y: -1.8, label: 0 },
  { x: -2.0, y: -0.6, label: 0 },
  { x: -1.4, y: -2.1, label: 0 },
  { x: -0.9, y: -0.9, label: 0 },
  { x: -1.8, y: 0.4, label: 0 },
  { x: 1.1, y: 1.4, label: 1 },
  { x: 1.8, y: 0.5, label: 1 },
  { x: 2.2, y: 2.1, label: 1 },
  { x: 0.9, y: 2.3, label: 1 },
  { x: 2.6, y: 1.2, label: 1 },
]

const SIZE = 320
const RANGE = 3.5

const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))))
const toSvg = (v: number, invert = false) =>
  invert
    ? ((RANGE - v) / (RANGE * 2)) * SIZE
    : ((v + RANGE) / (RANGE * 2)) * SIZE

function computeMetrics(points: LabeledPoint[], w1: number, w2: number, b: number) {
  if (points.length === 0) return { loss: 0, accuracy: 0 }
  let loss = 0
  let correct = 0
  for (const p of points) {
    const prob = Math.max(1e-6, Math.min(1 - 1e-6, sigmoid(w1 * p.x + w2 * p.y + b)))
    loss += -(p.label * Math.log(prob) + (1 - p.label) * Math.log(1 - prob))
    if ((prob >= 0.5 ? 1 : 0) === p.label) correct += 1
  }
  return { loss: loss / points.length, accuracy: (correct / points.length) * 100 }
}

export function LogisticRegressionPlayground() {
  const [points, setPoints] = React.useState<LabeledPoint[]>(INITIAL_POINTS)
  const [activeClass, setActiveClass] = React.useState<0 | 1>(1)
  const [w1, setW1] = React.useState(0.1)
  const [w2, setW2] = React.useState(-0.4)
  const [b, setB] = React.useState(0.0)
  const [epoch, setEpoch] = React.useState(0)
  const [running, setRunning] = React.useState(false)

  const metrics = React.useMemo(() => computeMetrics(points, w1, w2, b), [points, w1, w2, b])

  const stepOnce = React.useCallback(() => {
    const n = points.length
    if (n === 0) return
    const lr = 0.25
    let dw1 = 0
    let dw2 = 0
    let db = 0
    for (const p of points) {
      const err = sigmoid(w1 * p.x + w2 * p.y + b) - p.label
      dw1 += (err * p.x) / n
      dw2 += (err * p.y) / n
      db += err / n
    }
    setW1((prev) => prev - lr * dw1)
    setW2((prev) => prev - lr * dw2)
    setB((prev) => prev - lr * db)
    setEpoch((e) => e + 1)
  }, [points, w1, w2, b])

  React.useEffect(() => {
    if (!running) return
    const id = window.setInterval(stepOnce, 100)
    return () => window.clearInterval(id)
  }, [running, stepOnce])

  function handleClick(event: React.MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const sx = ((event.clientX - rect.left) / rect.width) * SIZE
    const sy = ((event.clientY - rect.top) / rect.height) * SIZE
    const x = Number(((sx / SIZE) * RANGE * 2 - RANGE).toFixed(2))
    const y = Number((RANGE - (sy / SIZE) * RANGE * 2).toFixed(2))
    setPoints((prev) => [...prev, { x, y, label: activeClass }])
  }

  function handleReset() {
    setRunning(false)
    setPoints(INITIAL_POINTS)
    setW1(0.1)
    setW2(-0.4)
    setB(0.0)
    setEpoch(0)
  }

  // Decision boundary: w1*x + w2*y + b = 0
  let lineCoords: { x1: number; y1: number; x2: number; y2: number } | null = null
  if (Math.abs(w2) > 0.01) {
    const yLeft = -(w1 * -RANGE + b) / w2
    const yRight = -(w1 * RANGE + b) / w2
    lineCoords = { x1: toSvg(-RANGE), y1: toSvg(yLeft, true), x2: toSvg(RANGE), y2: toSvg(yRight, true) }
  } else if (Math.abs(w1) > 0.01) {
    const xVal = -b / w1
    lineCoords = { x1: toSvg(xVal), y1: 0, x2: toSvg(xVal), y2: SIZE }
  }

  const cells = 14
  const cellSize = SIZE / cells

  return (
    <Card>
      <CardHeader>
        <CardTitle>Logistic Regression Classifier</CardTitle>
        <CardDescription>
          Click to add Class 0 (rose) or Class 1 (teal) points, then run gradient descent to learn
          a decision boundary using binary cross-entropy loss.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-[auto_1fr]">
        <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-xl border border-border bg-muted/20 p-2">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            onClick={handleClick}
            className="h-auto w-full cursor-crosshair select-none rounded-lg"
            role="img"
            aria-label="Logistic regression decision boundary"
          >
            {/* Probability shading */}
            {Array.from({ length: cells }).map((_, row) =>
              Array.from({ length: cells }).map((__, col) => {
                const cx = ((col + 0.5) / cells) * RANGE * 2 - RANGE
                const cy = RANGE - ((row + 0.5) / cells) * RANGE * 2
                const p = sigmoid(w1 * cx + w2 * cy + b)
                const color =
                  p >= 0.5
                    ? `rgba(45, 212, 191, ${((p - 0.5) * 0.55).toFixed(2)})`
                    : `rgba(244, 63, 94, ${((0.5 - p) * 0.55).toFixed(2)})`
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={col * cellSize}
                    y={row * cellSize}
                    width={cellSize + 0.5}
                    height={cellSize + 0.5}
                    fill={color}
                  />
                )
              })
            )}

            {/* Boundary line */}
            {lineCoords && (
              <line
                x1={lineCoords.x1}
                y1={lineCoords.y1}
                x2={lineCoords.x2}
                y2={lineCoords.y2}
                stroke="#6366f1"
                strokeWidth={2.5}
                strokeDasharray="6 4"
              />
            )}

            {/* Points */}
            {points.map((p, idx) => (
              <circle
                key={idx}
                cx={toSvg(p.x)}
                cy={toSvg(p.y, true)}
                r={6}
                className={
                  p.label === 1
                    ? "fill-teal-400 stroke-slate-900"
                    : "fill-rose-500 stroke-slate-900"
                }
                strokeWidth={1.5}
              />
            ))}
          </svg>
        </div>

        <div className="flex flex-col justify-between space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Accuracy</p>
              <p className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {metrics.accuracy.toFixed(0)}%
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Log Loss</p>
              <p className="font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
                {metrics.loss.toFixed(3)}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Epoch</p>
              <p className="font-mono text-xl font-bold">{epoch}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Click to place point class:</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={activeClass === 0 ? "default" : "outline"}
                onClick={() => setActiveClass(0)}
                className={activeClass === 0 ? "bg-rose-600 text-white hover:bg-rose-500" : ""}
              >
                Class 0 (Rose)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={activeClass === 1 ? "default" : "outline"}
                onClick={() => setActiveClass(1)}
                className={activeClass === 1 ? "bg-teal-600 text-white hover:bg-teal-500" : ""}
              >
                Class 1 (Teal)
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/20 p-3 font-mono text-xs text-muted-foreground">
            z = {w1.toFixed(2)}·x₁ + {w2.toFixed(2)}·x₂ + {b.toFixed(2)}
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
      </CardContent>
    </Card>
  )
}
