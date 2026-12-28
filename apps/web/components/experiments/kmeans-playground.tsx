"use client"

import * as React from "react"
import { RotateCcw, StepForward } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"

interface ClusterPoint {
  x: number
  y: number
  cluster: number
}

interface Centroid {
  x: number
  y: number
}

const COLORS = ["#6366f1", "#14b8a6", "#f43f5e", "#f59e0b", "#8b5cf6"]
const SIZE = 320

const BASE_POINTS: Array<{ x: number; y: number }> = [
  { x: 65, y: 80 }, { x: 82, y: 65 }, { x: 95, y: 92 }, { x: 55, y: 108 }, { x: 105, y: 72 },
  { x: 225, y: 75 }, { x: 245, y: 95 }, { x: 210, y: 110 }, { x: 255, y: 65 }, { x: 235, y: 120 },
  { x: 145, y: 230 }, { x: 165, y: 250 }, { x: 125, y: 245 }, { x: 185, y: 225 }, { x: 155, y: 210 },
  { x: 75, y: 230 }, { x: 245, y: 235 },
]

function makeInitialCentroids(k: number): Centroid[] {
  const presets: Centroid[] = [
    { x: 150, y: 80 },
    { x: 170, y: 170 },
    { x: 110, y: 160 },
    { x: 230, y: 175 },
    { x: 90, y: 250 },
  ]
  return presets.slice(0, k).map((c) => ({ ...c }))
}

function assignClusters(
  points: ClusterPoint[],
  centroids: Centroid[]
): { points: ClusterPoint[]; inertia: number } {
  let inertia = 0
  const updated = points.map((p) => {
    let bestIdx = 0
    let bestDist = Number.POSITIVE_INFINITY
    centroids.forEach((c, idx) => {
      const dx = p.x - c.x
      const dy = p.y - c.y
      const dist = dx * dx + dy * dy
      if (dist < bestDist) {
        bestDist = dist
        bestIdx = idx
      }
    })
    inertia += bestDist
    return { ...p, cluster: bestIdx }
  })
  return { points: updated, inertia }
}

function moveCentroids(points: ClusterPoint[], centroids: Centroid[]): Centroid[] {
  return centroids.map((c, idx) => {
    const members = points.filter((p) => p.cluster === idx)
    if (members.length === 0) return c
    const mx = members.reduce((sum, p) => sum + p.x, 0) / members.length
    const my = members.reduce((sum, p) => sum + p.y, 0) / members.length
    return { x: mx, y: my }
  })
}

export function KMeansPlayground() {
  const [k, setK] = React.useState(3)
  const [phase, setPhase] = React.useState<"assign" | "update">("assign")
  const [stepCount, setStepCount] = React.useState(0)
  const [inertia, setInertia] = React.useState(0)
  const [points, setPoints] = React.useState<ClusterPoint[]>(() =>
    BASE_POINTS.map((p) => ({ ...p, cluster: -1 }))
  )
  const [centroids, setCentroids] = React.useState<Centroid[]>(() => makeInitialCentroids(3))

  function reset(nextK = k) {
    setK(nextK)
    setPhase("assign")
    setStepCount(0)
    setInertia(0)
    setPoints(BASE_POINTS.map((p) => ({ ...p, cluster: -1 })))
    setCentroids(makeInitialCentroids(nextK))
  }

  function handleStep() {
    if (phase === "assign") {
      const result = assignClusters(points, centroids)
      setPoints(result.points)
      setInertia(Math.round(result.inertia))
      setPhase("update")
    } else {
      const moved = moveCentroids(points, centroids)
      setCentroids(moved)
      setPhase("assign")
    }
    setStepCount((s) => s + 1)
  }

  function handleClick(event: React.MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.round(((event.clientX - rect.left) / rect.width) * SIZE)
    const y = Math.round(((event.clientY - rect.top) / rect.height) * SIZE)
    setPoints((prev) => [...prev, { x, y, cluster: -1 }])
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>K-Means Clustering Visualizer</CardTitle>
        <CardDescription>
          Click to add unlabeled points, choose K, and step through the two alternating K-Means
          phases: Assign points to the nearest centroid, then Move centroids to the cluster mean.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-[auto_1fr]">
        <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-xl border border-border bg-muted/20 p-2">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            onClick={handleClick}
            className="h-auto w-full cursor-crosshair select-none rounded-lg"
            role="img"
            aria-label="K-Means clustering canvas"
          >
            {/* Lines connecting assigned points to centroid */}
            {points.map((p, idx) =>
              p.cluster >= 0 && centroids[p.cluster] ? (
                <line
                  key={`line-${idx}`}
                  x1={p.x}
                  y1={p.y}
                  x2={centroids[p.cluster].x}
                  y2={centroids[p.cluster].y}
                  stroke={COLORS[p.cluster % COLORS.length]}
                  strokeOpacity={0.28}
                  strokeWidth={1.25}
                />
              ) : null
            )}

            {/* Data points */}
            {points.map((p, idx) => (
              <circle
                key={`pt-${idx}`}
                cx={p.x}
                cy={p.y}
                r={5.5}
                fill={p.cluster >= 0 ? COLORS[p.cluster % COLORS.length] : "#94a3b8"}
                className="stroke-background"
                strokeWidth={1.5}
              />
            ))}

            {/* Centroids */}
            {centroids.map((c, idx) => (
              <g key={`c-${idx}`} transform={`translate(${c.x}, ${c.y})`}>
                <rect
                  x={-8}
                  y={-8}
                  width={16}
                  height={16}
                  rx={3}
                  fill={COLORS[idx % COLORS.length]}
                  stroke="#0f172a"
                  strokeWidth={2}
                />
              </g>
            ))}
          </svg>
        </div>

        <div className="flex flex-col justify-between space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Steps</p>
              <p className="font-mono text-2xl font-bold">{stepCount}</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">Inertia</p>
              <p className="font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {inertia > 0 ? inertia.toLocaleString() : "—"}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="kmeans-k">Clusters (K)</Label>
              <span className="font-mono text-muted-foreground">{k}</span>
            </div>
            <input
              id="kmeans-k"
              type="range"
              min={2}
              max={5}
              step={1}
              value={k}
              onChange={(e) => reset(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
            Next step:{" "}
            <strong className="text-foreground">
              {phase === "assign" ? "Assign points to nearest centroid" : "Move centroids to mean"}
            </strong>
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={handleStep}
              className="bg-indigo-600 text-white hover:bg-indigo-500"
            >
              <StepForward className="size-4" />
              {phase === "assign" ? "Assign Points" : "Update Centroids"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => reset(k)}>
              <RotateCcw className="size-4" />
              Reset
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
