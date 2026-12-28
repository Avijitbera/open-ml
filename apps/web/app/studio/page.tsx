"use client"

import * as React from "react"
import Link from "next/link"
import {
  Database,
  Download,
  History,
  Loader2,
  Play,
  Plug,
  Sparkles,
  Upload,
} from "lucide-react"
import { LearnerShell } from "@/components/learner-shell"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAgentStore } from "@/store/agent-store"
import { cn } from "cn"

interface DatasetInfo {
  id: string
  name: string
  row_count: number
  columns: string[]
  numeric_columns: string[]
  missing_counts: Record<string, number>
  preview: Array<Record<string, string>>
  created_at: string
}

interface AlgorithmInfo {
  id: string
  name: string
  task: string
  description: string
  requires_target: boolean
  default_epochs: number
  default_lr: number
}

interface TrainingJob {
  id: string
  dataset_id: string
  dataset_name: string
  algorithm: string
  features: string[]
  target: string | null
  epochs: number
  learning_rate: number
  status: string
  metrics: Record<string, number>
  loss_history: number[]
  logs: string[]
  duration_ms: number
  created_at: string
  model: Record<string, unknown>
}

const SAMPLE_CSV = [
  "size,bedrooms,price,high_price",
  "800,1,150,0",
  "1000,2,200,0",
  "1200,2,240,0",
  "1400,3,280,0",
  "1600,3,320,1",
  "1850,3,370,1",
  "2000,4,400,1",
  "2400,4,480,1",
].join("\n")

export default function StudioPage() {
  const { agentUrl, token, connected } = useAgentStore()
  const baseUrl = agentUrl.trim().replace(/\/$/, "")

  const [datasets, setDatasets] = React.useState<DatasetInfo[]>([])
  const [algorithms, setAlgorithms] = React.useState<AlgorithmInfo[]>([])
  const [jobs, setJobs] = React.useState<TrainingJob[]>([])
  const [selectedDatasetId, setSelectedDatasetId] = React.useState<string>("")
  const [algorithm, setAlgorithm] = React.useState<string>("linear_regression")
  const [features, setFeatures] = React.useState<string[]>([])
  const [target, setTarget] = React.useState<string>("")
  const [epochs, setEpochs] = React.useState(120)
  const [learningRate, setLearningRate] = React.useState(0.1)
  const [kClusters, setKClusters] = React.useState(3)
  const [training, setTraining] = React.useState(false)
  const [activeJob, setActiveJob] = React.useState<TrainingJob | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!token || !connected) return
    let active = true
    Promise.all([
      fetch(`${baseUrl}/datasets`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${baseUrl}/training/algorithms`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`${baseUrl}/training/jobs`, { headers: { Authorization: `Bearer ${token}` } }),
    ])
      .then(async ([dsRes, algoRes, jobRes]) => {
        if (!active) return
        if (dsRes.ok) {
          const d = (await dsRes.json()) as { datasets: DatasetInfo[] }
          if (active) {
            setDatasets(d.datasets)
            setSelectedDatasetId((prev) => prev || d.datasets[0]?.id || "")
          }
        }
        if (algoRes.ok) {
          const a = (await algoRes.json()) as { algorithms: AlgorithmInfo[] }
          if (active) setAlgorithms(a.algorithms)
        }
        if (jobRes.ok) {
          const j = (await jobRes.json()) as { jobs: TrainingJob[] }
          if (active) {
            setJobs(j.jobs)
            setActiveJob((prev) => prev ?? j.jobs[0] ?? null)
          }
        }
      })
      .catch(() => {
        if (active) setError("Could not reach the local agent.")
      })
    return () => {
      active = false
    }
  }, [baseUrl, token, connected])

  const currentDataset = datasets.find((d) => d.id === selectedDatasetId) ?? null
  const currentAlgo = algorithms.find((a) => a.id === algorithm) ?? null

  async function uploadCsv(name: string, csvText: string) {
    if (!token) return
    setError(null)
    try {
      const res = await fetch(`${baseUrl}/datasets/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name, csv_text: csvText }),
      })
      if (!res.ok) {
        const body = (await res.json()) as { detail?: string }
        setError(body.detail ?? "Dataset upload failed.")
        return
      }
      const created = (await res.json()) as DatasetInfo
      setDatasets((prev) => [created, ...prev])
      setSelectedDatasetId(created.id)
      const cols = created.numeric_columns
      setFeatures(cols.slice(0, Math.max(1, cols.length - 1)))
      setTarget(cols.length > 1 ? cols[cols.length - 1] : "")
    } catch {
      setError("Failed to upload dataset to the local agent.")
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const text = await file.text()
    await uploadCsv(file.name, text)
    event.target.value = ""
  }

  async function handleTrain() {
    if (!token || !currentDataset) return
    setTraining(true)
    setError(null)
    try {
      const res = await fetch(`${baseUrl}/training/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          dataset_id: currentDataset.id,
          algorithm,
          features,
          target: currentAlgo?.requires_target ? target : null,
          epochs,
          learning_rate: learningRate,
          k_clusters: kClusters,
        }),
      })
      if (!res.ok) {
        const body = (await res.json()) as { detail?: string }
        setError(body.detail ?? "Training failed.")
        setTraining(false)
        return
      }
      const job = (await res.json()) as TrainingJob
      setActiveJob(job)
      setJobs((prev) => [job, ...prev])
    } catch {
      setError("Training request failed.")
    } finally {
      setTraining(false)
    }
  }

  function downloadModel(job: TrainingJob) {
    const payload = JSON.stringify(
      { job_id: job.id, algorithm: job.algorithm, metrics: job.metrics, model: job.model },
      null,
      2
    )
    const blob = new Blob([payload], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `openml-${job.algorithm}-${job.id.slice(0, 6)}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  function toggleFeature(col: string) {
    setFeatures((prev) =>
      prev.includes(col) ? prev.filter((item) => item !== col) : [...prev, col]
    )
  }

  const lossPoints = React.useMemo(() => {
    const hist = activeJob?.loss_history ?? []
    if (hist.length === 0) return ""
    const max = Math.max(...hist, 1e-6)
    const min = Math.min(...hist, 0)
    const span = Math.max(1e-6, max - min)
    return hist
      .map((val, idx) => {
        const x = hist.length <= 1 ? 0 : (idx / (hist.length - 1)) * 320
        const y = 92 - ((val - min) / span) * 80
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(" ")
  }, [activeJob])

  return (
    <LearnerShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">ML Studio</h1>
          <p className="mt-1.5 text-muted-foreground">
            Upload CSV datasets, configure algorithms visually, train real models on your paired
            local agent, and export trained weights.
          </p>
        </div>

        {!connected || !token ? (
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Plug className="size-5 text-amber-500" />
                Pair your Local Agent first
              </CardTitle>
              <CardDescription>
                Real model training runs locally on your computer via `openml-agent`. Connect it in
                Compute Studio to get started.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/compute"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-indigo-600 text-white hover:bg-indigo-500"
                )}
              >
                Open Compute Studio
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
              >
                {error}
              </div>
            )}

            {/* Dataset & Model Config */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Database className="size-5 text-indigo-500" />
                    Dataset Manager
                  </CardTitle>
                  <CardDescription>Upload a CSV file or load the sample housing dataset.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "cursor-pointer"
                      )}
                    >
                      <Upload className="size-4" />
                      Upload CSV
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void uploadCsv("sample-housing.csv", SAMPLE_CSV)}
                    >
                      <Sparkles className="size-4" />
                      Load Sample Dataset
                    </Button>
                  </div>

                  {currentDataset && (
                    <div className="space-y-3">
                      <p className="text-xs text-muted-foreground">
                        Active:{" "}
                        <strong className="text-foreground">{currentDataset.name}</strong> (
                        {currentDataset.row_count} rows, {currentDataset.columns.length} columns)
                      </p>
                      <div className="overflow-x-auto rounded-lg border border-border">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-muted/60">
                            <tr>
                              {currentDataset.columns.map((col) => (
                                <th key={col} className="px-2.5 py-1.5 font-medium">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/60">
                            {currentDataset.preview.map((row, idx) => (
                              <tr key={idx}>
                                {currentDataset.columns.map((col) => (
                                  <td key={col} className="px-2.5 py-1 font-mono">
                                    {row[col]}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Training Configuration</CardTitle>
                  <CardDescription>Pick an algorithm, columns, and hyperparameters.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="algo-select">Algorithm</Label>
                    <select
                      id="algo-select"
                      value={algorithm}
                      onChange={(e) => setAlgorithm(e.target.value)}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {(algorithms.length > 0
                        ? algorithms
                        : [
                            { id: "linear_regression", name: "Linear Regression" },
                            { id: "logistic_regression", name: "Logistic Regression" },
                            { id: "kmeans", name: "K-Means Clustering" },
                          ]
                      ).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {currentDataset && (
                    <>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Feature columns</Label>
                        <div className="flex flex-wrap gap-1.5">
                          {currentDataset.numeric_columns.map((col) => {
                            const selected = features.includes(col)
                            return (
                              <button
                                key={col}
                                type="button"
                                onClick={() => toggleFeature(col)}
                                className={cn(
                                  "rounded-full border px-2.5 py-1 text-xs transition-colors",
                                  selected
                                    ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                    : "border-border text-muted-foreground hover:bg-muted"
                                )}
                              >
                                {col}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {currentAlgo?.requires_target !== false && algorithm !== "kmeans" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="target-select">Target column</Label>
                          <select
                            id="target-select"
                            value={target}
                            onChange={(e) => setTarget(e.target.value)}
                            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                          >
                            <option value="">Select target...</option>
                            {currentDataset.numeric_columns.map((col) => (
                              <option key={col} value={col}>
                                {col}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="epochs-input">Epochs</Label>
                      <Input
                        id="epochs-input"
                        type="number"
                        min={1}
                        max={2000}
                        value={epochs}
                        onChange={(e) => setEpochs(Number(e.target.value))}
                      />
                    </div>
                    {algorithm === "kmeans" ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="k-input">Clusters (K)</Label>
                        <Input
                          id="k-input"
                          type="number"
                          min={2}
                          max={10}
                          value={kClusters}
                          onChange={(e) => setKClusters(Number(e.target.value))}
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Label htmlFor="lr-input">Learning rate</Label>
                        <Input
                          id="lr-input"
                          type="number"
                          step="0.01"
                          min={0.001}
                          max={5}
                          value={learningRate}
                          onChange={(e) => setLearningRate(Number(e.target.value))}
                        />
                      </div>
                    )}
                  </div>

                  <Button
                    disabled={training || !currentDataset || features.length === 0}
                    onClick={() => void handleTrain()}
                    className="w-full bg-indigo-600 text-white hover:bg-indigo-500"
                  >
                    {training ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Play className="size-4" />
                    )}
                    {training ? "Training..." : "Start Training Job"}
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Active Job Output */}
            {activeJob && (
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">
                      Training Output — {activeJob.algorithm}
                    </CardTitle>
                    <CardDescription>
                      {activeJob.dataset_name} • completed in {activeJob.duration_ms} ms
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => downloadModel(activeJob)}>
                    <Download className="size-4" />
                    Export Model (.json)
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-3">
                      {Object.entries(activeJob.metrics).map(([k, v]) => (
                        <div key={k} className="rounded-lg border border-border bg-muted/30 px-4 py-2.5">
                          <p className="text-[11px] uppercase text-muted-foreground">{k}</p>
                          <p className="font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
                            {v}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="mb-1 text-xs font-medium text-muted-foreground">Loss curve</p>
                      <svg viewBox="0 0 320 100" className="h-24 w-full">
                        <polyline
                          fill="none"
                          stroke="#6366f1"
                          strokeWidth={2.2}
                          points={lossPoints}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border bg-slate-950 p-3.5 font-mono text-xs text-slate-200">
                    {activeJob.logs.map((line, idx) => (
                      <p key={idx} className="leading-relaxed">
                        {line}
                      </p>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Experiment History */}
            {jobs.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <History className="size-5 text-indigo-500" />
                    Experiment History
                  </CardTitle>
                </CardHeader>
                <CardContent className="divide-y divide-border/60">
                  {jobs.map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => setActiveJob(job)}
                      className="flex w-full items-center justify-between gap-4 py-2.5 text-left text-xs transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      <div>
                        <span className="font-semibold">{job.algorithm}</span>{" "}
                        <span className="text-muted-foreground">on {job.dataset_name}</span>
                      </div>
                      <span className="font-mono text-muted-foreground">{job.duration_ms} ms</span>
                    </button>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </LearnerShell>
  )
}
