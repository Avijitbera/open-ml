"use client"

import * as React from "react"
import { Activity, Binary, CircleDot, ClipboardCheck } from "lucide-react"
import { KMeansPlayground } from "@/components/experiments/kmeans-playground"
import { LinearRegressionPlayground } from "@/components/experiments/linear-regression-playground"
import { LogisticRegressionPlayground } from "@/components/experiments/logistic-regression-playground"
import { MLQuizEngine } from "@/components/experiments/ml-quiz-engine"
import { LearnerShell } from "@/components/learner-shell"
import { cn } from "cn"

type ExperimentTab = "linear" | "logistic" | "kmeans" | "quiz"

const TABS: Array<{ id: ExperimentTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "linear", label: "Linear Regression", icon: Activity },
  { id: "logistic", label: "Logistic Regression", icon: Binary },
  { id: "kmeans", label: "K-Means", icon: CircleDot },
  { id: "quiz", label: "Quiz", icon: ClipboardCheck },
]

export default function ExperimentsPage() {
  const [activeTab, setActiveTab] = React.useState<ExperimentTab>("linear")

  return (
    <LearnerShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interactive Experiments</h1>
          <p className="mt-1.5 text-muted-foreground">
            Explore machine learning algorithms live in your browser — no code or GPU required.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-border/60 pb-3">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
                    : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="size-4" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {activeTab === "linear" && <LinearRegressionPlayground />}
        {activeTab === "logistic" && <LogisticRegressionPlayground />}
        {activeTab === "kmeans" && <KMeansPlayground />}
        {activeTab === "quiz" && <MLQuizEngine />}
      </div>
    </LearnerShell>
  )
}
