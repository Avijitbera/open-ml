"use client"

import * as React from "react"
import {
  CheckCircle2,
  Cpu,
  HardDrive,
  Loader2,
  Plug,
  RefreshCw,
  Terminal,
  Unplug,
  XCircle,
  Zap,
} from "lucide-react"
import { LearnerShell } from "@/components/learner-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAgentStore, type LiveMetrics } from "@/store/agent-store"
import { cn } from "cn"

export default function ComputePage() {
  const {
    agentUrl,
    token,
    connected,
    loading,
    benchmarking,
    error,
    hardware,
    metrics,
    devices,
    selectedDevice,
    installPlans,
    benchmark,
    setAgentUrl,
    setMetrics,
    clearError,
    pair,
    fetchHardware,
    fetchComputeConfig,
    selectDevice,
    runBenchmark,
    disconnect,
  } = useAgentStore()

  const [pairingCode, setPairingCode] = React.useState("")
  const [wsLive, setWsLive] = React.useState(false)

  // Refresh hardware report & M5 compute config when reopening with an existing token
  React.useEffect(() => {
    if (token && !hardware) {
      void fetchHardware().then((ok) => {
        if (ok) void fetchComputeConfig()
      })
    }
  }, [token, hardware, fetchHardware, fetchComputeConfig])

  // Stream live CPU & RAM metrics over WebSocket while paired
  React.useEffect(() => {
    if (!token || !connected) return
    const wsUrl =
      agentUrl.trim().replace(/\/$/, "").replace(/^http/, "ws") +
      `/ws?token=${encodeURIComponent(token)}`

    const socket = new WebSocket(wsUrl)
    socket.onopen = () => setWsLive(true)
    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as { type: string; data: LiveMetrics }
        if (msg.type === "metrics") setMetrics(msg.data)
      } catch {
        // ignore malformed frames
      }
    }
    socket.onclose = () => setWsLive(false)
    socket.onerror = () => setWsLive(false)

    return () => {
      setWsLive(false)
      socket.close()
    }
  }, [token, connected, agentUrl, setMetrics])

  async function handlePair(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const ok = await pair(pairingCode)
    if (ok) setPairingCode("")
  }

  const cpuPct = metrics?.cpu_percent ?? hardware?.cpu.usage_percent ?? 0
  const memPct = metrics?.memory_percent ?? hardware?.memory.usage_percent ?? 0
  const memUsed = metrics?.memory_used_gb ?? hardware?.memory.used_gb ?? 0
  const memTotal = metrics?.memory_total_gb ?? hardware?.memory.total_gb ?? 0

  return (
    <LearnerShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Compute Studio</h1>
            <p className="mt-1.5 text-muted-foreground">
              Securely pair the Open ML Python local agent to inspect your CPU, GPU, RAM, and ML
              frameworks.
            </p>
          </div>
          {connected && (
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
                  wsLive
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-border bg-muted/60 text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "size-2 rounded-full",
                    wsLive ? "bg-emerald-500" : "bg-muted-foreground"
                  )}
                />
                {wsLive ? "Live stream active" : "Connected"}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void fetchHardware()
                  void fetchComputeConfig()
                }}
              >
                <RefreshCw className="size-3.5" />
                Refresh
              </Button>
              <Button variant="ghost" size="sm" onClick={disconnect}>
                <Unplug className="size-3.5" />
                Disconnect
              </Button>
            </div>
          )}
        </div>

        {/* Pairing Card */}
        {!connected && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Plug className="size-5 text-indigo-500" />
                Connect Local Agent
              </CardTitle>
              <CardDescription>
                Start the local agent on your computer and enter the 6-digit pairing code printed in
                your terminal.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 font-mono text-xs">
                <Terminal className="size-4 shrink-0 text-indigo-500" />
                <span>cd agent &amp;&amp; uv run openml-agent</span>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handlePair} className="grid gap-4 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="agent-url">Agent URL</Label>
                  <Input
                    id="agent-url"
                    value={agentUrl}
                    onChange={(e) => {
                      setAgentUrl(e.target.value)
                      if (error) clearError()
                    }}
                    placeholder="http://127.0.0.1:8765"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pairing-code">Pairing code</Label>
                  <Input
                    id="pairing-code"
                    value={pairingCode}
                    onChange={(e) => {
                      setPairingCode(e.target.value)
                      if (error) clearError()
                    }}
                    placeholder="6-digit code"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-10 bg-indigo-600 text-white hover:bg-indigo-500"
                >
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <Plug className="size-4" />}
                  Pair Agent
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Hardware Dashboard */}
        {hardware && (
          <div className="space-y-6">
            {/* Live metrics row */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5">
                    <Zap className="size-4 text-indigo-500" />
                    Recommended Backend
                  </CardDescription>
                  <CardTitle className="font-mono text-2xl font-bold uppercase text-indigo-600 dark:text-indigo-400">
                    {hardware.recommended_backend}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {hardware.platform.system} {hardware.platform.machine} • Python{" "}
                  {hardware.platform.python_version}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5">
                    <Cpu className="size-4 text-teal-500" />
                    CPU Usage
                  </CardDescription>
                  <CardTitle className="font-mono text-2xl font-bold">
                    {cpuPct.toFixed(1)}%
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-teal-500 transition-all"
                      style={{ width: `${Math.min(100, cpuPct)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {hardware.cpu.physical_cores} physical / {hardware.cpu.logical_cores} logical
                    cores
                    {hardware.cpu.frequency_mhz ? ` • ${hardware.cpu.frequency_mhz} MHz` : ""}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5">
                    <HardDrive className="size-4 text-amber-500" />
                    Memory (RAM)
                  </CardDescription>
                  <CardTitle className="font-mono text-2xl font-bold">
                    {memPct.toFixed(1)}%
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${Math.min(100, memPct)}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {memUsed.toFixed(1)} GB / {memTotal.toFixed(1)} GB used
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* GPUs & Frameworks */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">GPU &amp; Accelerators</CardTitle>
                  <CardDescription>Detected local hardware acceleration devices.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {hardware.gpus.length > 0 ? (
                    hardware.gpus.map((gpu, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border p-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold">{gpu.name}</p>
                          <p className="text-xs text-muted-foreground uppercase">
                            {gpu.vendor} • {gpu.backend}
                            {gpu.memory_gb ? ` • ${gpu.memory_gb} GB VRAM` : ""}
                            {gpu.driver ? ` • OS/Driver ${gpu.driver}` : ""}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-medium",
                            gpu.available
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {gpu.available ? "Ready" : "Unavailable"}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No dedicated GPU detected — CPU training backend is available.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">ML Frameworks</CardTitle>
                  <CardDescription>Python packages detected inside the agent environment.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y divide-border/60">
                    {hardware.frameworks.map((fw) => (
                      <li key={fw.package} className="flex items-center justify-between py-2.5">
                        <span className="text-sm font-medium">{fw.name}</span>
                        {fw.installed ? (
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-3.5" />v{fw.version}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <XCircle className="size-3.5" />
                            Not installed
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* M5: Device Selection, Benchmark & Install Plans */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Device Selection &amp; Benchmark</CardTitle>
                  <CardDescription>
                    Choose your active compute backend and run a quick matrix benchmark.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    {devices.map((dev) => {
                      const active = selectedDevice === dev.id
                      return (
                        <button
                          key={dev.id}
                          type="button"
                          disabled={!dev.available}
                          onClick={() => void selectDevice(dev.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors",
                            active
                              ? "border-indigo-500 bg-indigo-500/10"
                              : "border-border hover:bg-muted/50",
                            !dev.available && "cursor-not-allowed opacity-50"
                          )}
                        >
                          <div>
                            <p className="text-sm font-semibold">{dev.name}</p>
                            <p className="text-xs text-muted-foreground">{dev.note}</p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase",
                              active
                                ? "bg-indigo-600 text-white"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {active ? "Active" : dev.backend}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                    <Button
                      size="sm"
                      disabled={benchmarking}
                      onClick={() => void runBenchmark()}
                      className="bg-indigo-600 text-white hover:bg-indigo-500"
                    >
                      {benchmarking ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Zap className="size-4" />
                      )}
                      {benchmarking ? "Benchmarking..." : "Run Benchmark"}
                    </Button>
                    {benchmark && (
                      <div className="text-right font-mono text-xs">
                        <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {benchmark.score} {benchmark.unit}
                        </p>
                        <p className="text-muted-foreground">
                          {benchmark.engine} • {benchmark.duration_ms} ms
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Runtime Install Plans</CardTitle>
                  <CardDescription>
                    User-approved commands to install missing ML libraries inside the agent
                    environment.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {installPlans.map((plan) => (
                    <div
                      key={plan.package}
                      className="space-y-1.5 rounded-lg border border-border p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{plan.name}</span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-medium",
                            plan.installed
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          )}
                        >
                          {plan.installed ? "Installed" : "Optional"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{plan.description}</p>
                      {!plan.installed && (
                        <code className="block overflow-x-auto rounded bg-muted px-2.5 py-1.5 font-mono text-[11px]">
                          {plan.command}
                        </code>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </LearnerShell>
  )
}
