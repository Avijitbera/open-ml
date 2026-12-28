"use client"

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

export interface HardwareReport {
  platform: {
    system: string
    release: string
    machine: string
    python_version: string
  }
  cpu: {
    architecture: string
    processor: string
    physical_cores: number
    logical_cores: number
    frequency_mhz: number | null
    usage_percent: number
  }
  memory: {
    total_gb: number
    available_gb: number
    used_gb: number
    usage_percent: number
  }
  gpus: Array<{
    vendor: string
    backend: string
    name: string
    memory_gb: number | null
    driver: string | null
    available: boolean
  }>
  frameworks: Array<{
    name: string
    package: string
    installed: boolean
    version: string | null
  }>
  recommended_backend: string
}

export interface ComputeDevice {
  id: string
  name: string
  vendor: string
  backend: string
  available: boolean
  ready: boolean
  note: string
}

export interface InstallPlan {
  package: string
  name: string
  installed: boolean
  command: string
  description: string
}

export interface BenchmarkResult {
  device: string
  engine: string
  matrix_size: number
  duration_ms: number
  score: number
  unit: string
}

export interface LiveMetrics {
  cpu_percent: number
  memory_percent: number
  memory_used_gb: number
  memory_total_gb: number
}

interface AgentState {
  agentUrl: string
  token: string | null
  connected: boolean
  loading: boolean
  benchmarking: boolean
  error: string | null
  hardware: HardwareReport | null
  metrics: LiveMetrics | null
  devices: ComputeDevice[]
  selectedDevice: string
  installPlans: InstallPlan[]
  benchmark: BenchmarkResult | null
  setAgentUrl: (url: string) => void
  setMetrics: (metrics: LiveMetrics) => void
  clearError: () => void
  pair: (code: string) => Promise<boolean>
  fetchHardware: () => Promise<boolean>
  fetchComputeConfig: () => Promise<void>
  selectDevice: (deviceId: string) => Promise<void>
  runBenchmark: () => Promise<void>
  disconnect: () => void
}

const normalizeUrl = (url: string) => url.trim().replace(/\/$/, "")

export const useAgentStore = create<AgentState>()(
  persist(
    (set, get) => ({
      agentUrl: "http://127.0.0.1:8765",
      token: null,
      connected: false,
      loading: false,
      benchmarking: false,
      error: null,
      hardware: null,
      metrics: null,
      devices: [],
      selectedDevice: "cpu",
      installPlans: [],
      benchmark: null,

      setAgentUrl: (url) => set({ agentUrl: url }),
      setMetrics: (metrics) => set({ metrics }),
      clearError: () => set({ error: null }),

      pair: async (code) => {
        const base = normalizeUrl(get().agentUrl)
        set({ loading: true, error: null })
        try {
          const res = await fetch(`${base}/pair`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: code.trim() }),
          })
          if (!res.ok) {
            set({
              loading: false,
              error: res.status === 403 ? "Invalid pairing code." : "Failed to pair with agent.",
            })
            return false
          }
          const data = (await res.json()) as { token: string }
          set({ token: data.token, connected: true, loading: false, error: null })
          await get().fetchHardware()
          await get().fetchComputeConfig()
          return true
        } catch {
          set({
            loading: false,
            error: `Cannot reach agent at ${base}. Make sure openml-agent is running.`,
          })
          return false
        }
      },

      fetchHardware: async () => {
        const base = normalizeUrl(get().agentUrl)
        const token = get().token
        if (!token) return false
        try {
          const res = await fetch(`${base}/hardware`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          })
          if (res.status === 401) {
            set({ token: null, connected: false, hardware: null, error: "Pairing session expired." })
            return false
          }
          if (!res.ok) throw new Error("Failed to fetch hardware info.")
          const report = (await res.json()) as HardwareReport
          set({ hardware: report, connected: true, error: null })
          return true
        } catch {
          set({ connected: false })
          return false
        }
      },

      fetchComputeConfig: async () => {
        const base = normalizeUrl(get().agentUrl)
        const token = get().token
        if (!token) return
        try {
          const res = await fetch(`${base}/compute/devices`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          })
          if (!res.ok) return
          const data = (await res.json()) as {
            selected_device: string
            devices: ComputeDevice[]
            install_plans: InstallPlan[]
          }
          set({
            selectedDevice: data.selected_device,
            devices: data.devices,
            installPlans: data.install_plans,
          })
        } catch {
          // ignore transient network errors
        }
      },

      selectDevice: async (deviceId) => {
        const base = normalizeUrl(get().agentUrl)
        const token = get().token
        if (!token) return
        try {
          const res = await fetch(`${base}/compute/select`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ device_id: deviceId }),
          })
          if (!res.ok) {
            set({ error: `Could not select compute device "${deviceId}".` })
            return
          }
          set({ selectedDevice: deviceId, error: null })
        } catch {
          set({ error: "Failed to contact agent while switching device." })
        }
      },

      runBenchmark: async () => {
        const base = normalizeUrl(get().agentUrl)
        const token = get().token
        if (!token) return
        set({ benchmarking: true, error: null })
        try {
          const res = await fetch(`${base}/compute/benchmark`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Benchmark failed.")
          const result = (await res.json()) as BenchmarkResult
          set({ benchmark: result, benchmarking: false })
        } catch {
          set({ benchmarking: false, error: "Hardware benchmark failed." })
        }
      },

      disconnect: () =>
        set({
          token: null,
          connected: false,
          hardware: null,
          metrics: null,
          devices: [],
          installPlans: [],
          benchmark: null,
          error: null,
        }),
    }),
    {
      name: "openml-agent",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ agentUrl: state.agentUrl, token: state.token }),
    }
  )
)
