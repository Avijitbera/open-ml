"use client"

import Link from "next/link"
import {
  ArrowRight,
  BookOpen,
  Cpu,
  FlaskConical,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
  Trophy,
  Workflow,
} from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { buttonVariants } from "@/components/ui/button"
import { useAuthStore } from "@/store/auth-store"
import { cn } from "cn"

const FEATURES = [
  {
    icon: BookOpen,
    title: "Guided ML Curriculum",
    description:
      "Learn foundations, math, supervised & unsupervised learning, deep learning, and LLMs with interactive MDX lessons and KaTeX formulas.",
  },
  {
    icon: FlaskConical,
    title: "Interactive Experiments",
    description:
      "Play with linear regression, gradient descent, K-Means, decision trees, and neural networks directly in your browser via Web Workers.",
  },
  {
    icon: Trophy,
    title: "Gamified Progress",
    description:
      "Earn XP, level up, unlock achievements, keep daily streaks, and follow a structured skill tree synced to your learner account.",
  },
  {
    icon: Cpu,
    title: "Local Hardware & GPU",
    description:
      "Pair the Python local agent to detect CPU, RAM, NVIDIA CUDA, Apple MPS, or AMD ROCm and benchmark your own machine.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy & Local-First",
    description:
      "Your datasets and local training jobs stay on your machine. Cloud sync is cleanly separated from local model execution.",
  },
  {
    icon: GitBranch,
    title: "Open Source & Extensible",
    description:
      "Licensed under Apache 2.0 with a community-driven YAML + MDX curriculum and Python Pydantic schemas as the single source of truth.",
  },
]

const MODES = [
  {
    badge: "Auth Required",
    title: "Learner Mode",
    description:
      "Sign in to access guided learning paths, interactive visualizations, quizzes, practical challenges, XP, and synced progress.",
    icon: BookOpen,
    accent: "from-indigo-500/15 to-cyan-500/10 border-indigo-500/25",
  },
  {
    badge: "Local Compute",
    title: "Compute Studio",
    description:
      "Connect your computer with the Python local agent to configure runtimes, inspect datasets, run training jobs, and export models.",
    icon: Cpu,
    accent: "from-sky-500/15 to-teal-500/10 border-sky-500/25",
  },
  {
    badge: "Coming Soon",
    title: "Visual ML Studio",
    description:
      "Drag-and-drop neural network builder, visual data preprocessing pipelines, experiment comparison, and model deployment.",
    icon: Layers,
    accent: "from-violet-500/15 to-indigo-500/10 border-violet-500/25",
  },
]

const STEPS = [
  {
    step: "01",
    title: "Learn",
    description:
      "Create your account and master AI/ML concepts visually with interactive lessons, math breakdowns, quizzes, and XP.",
  },
  {
    step: "02",
    title: "Connect",
    description:
      "Securely pair the Open ML Python local agent to detect your CPU, GPU, and compatible ML frameworks.",
  },
  {
    step: "03",
    title: "Train",
    description:
      "Upload datasets, configure scikit-learn or PyTorch models visually, watch live metrics, and export trained models.",
  },
]

export default function LandingPage() {
  const user = useAuthStore((state) => state.user)
  const hasHydrated = useAuthStore((state) => state.hasHydrated)
  const isSignedIn = hasHydrated && Boolean(user)

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/60">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(45,212,191,0.10),transparent_50%)]" />
          <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 sm:py-28">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300">
              <Sparkles className="size-3.5" />
              Open-Source Machine Learning Platform • Apache 2.0
            </div>

            <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
              Learn AI visually.{" "}
              <span className="bg-gradient-to-r from-indigo-500 via-sky-500 to-teal-400 bg-clip-text text-transparent">
                Train real models
              </span>{" "}
              on your own hardware.
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
              Open ML combines gamified, interactive machine learning education with a local-first
              model training studio powered by your CPU, NVIDIA, Apple, or AMD GPU.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {isSignedIn ? (
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-11 bg-indigo-600 px-6 text-white hover:bg-indigo-500"
                  )}
                >
                  Go to Dashboard
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "h-11 bg-indigo-600 px-6 text-white hover:bg-indigo-500"
                    )}
                  >
                    Start Learning Free
                    <ArrowRight className="size-4" />
                  </Link>
                  <Link
                    href="/login"
                    className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-6")}
                  >
                    Log in to Learner Mode
                  </Link>
                </>
              )}
            </div>

            <p className="mt-5 text-xs text-muted-foreground">
              Free & open source • Account required for Learner Mode progress & XP
            </p>
          </div>
        </section>

        {/* Product Modes */}
        <section id="modes" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight">One platform, three modes</h2>
            <p className="mt-3 text-muted-foreground">
              Start with guided lessons and grow into real local ML training and visual model design.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {MODES.map((mode) => {
              const Icon = mode.icon
              return (
                <div
                  key={mode.title}
                  className={cn(
                    "flex flex-col rounded-2xl border bg-gradient-to-br p-6 transition-transform hover:-translate-y-0.5",
                    mode.accent
                  )}
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="inline-flex size-10 items-center justify-center rounded-lg bg-background/80 shadow-xs">
                      <Icon className="size-5 text-indigo-500" />
                    </div>
                    <span className="rounded-full border border-border/80 bg-background/70 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                      {mode.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold">{mode.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {mode.description}
                  </p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-y border-border/60 bg-muted/30 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 text-center">
              <h2 className="text-3xl font-bold tracking-tight">Built for learners and builders</h2>
              <p className="mt-3 text-muted-foreground">
                Understand the math, experiment visually, and transition smoothly to PyTorch and
                scikit-learn.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-border bg-card p-6 shadow-xs"
                  >
                    <div className="mb-4 inline-flex size-10 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-500">
                      <Icon className="size-5" />
                    </div>
                    <h3 className="font-semibold">{feature.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mb-12 flex flex-col items-center text-center">
            <div className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-indigo-500 uppercase">
              <Workflow className="size-4" />
              How It Works
            </div>
            <h2 className="text-3xl font-bold tracking-tight">Learn → Connect → Train</h2>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {STEPS.map((item) => (
              <div key={item.step} className="relative rounded-xl border border-border/80 bg-card p-6">
                <span className="font-mono text-3xl font-bold text-indigo-500/30">
                  {item.step}
                </span>
                <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="rounded-2xl border border-indigo-500/25 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-12 text-center text-white sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to start your Open ML journey?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
              Create your account to enter Learner Mode, track your XP and streaks, and get ready to
              train real models on your own hardware.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={isSignedIn ? "/dashboard" : "/signup"}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-11 bg-white px-6 text-slate-900 hover:bg-slate-100"
                )}
              >
                {isSignedIn ? "Open Dashboard" : "Create Free Account"}
                <ArrowRight className="size-4" />
              </Link>
              <a
                href="https://github.com/Avijitbera/open-ml"
                target="_blank"
                rel="noreferrer"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 border-white/25 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
                )}
              >
                Star on GitHub
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
