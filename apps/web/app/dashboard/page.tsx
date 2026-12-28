"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Lock,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react"
import { LearnerShell } from "@/components/learner-shell"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { fetchManifest, type CourseSummary } from "@/lib/curriculum-api"
import { useAuthStore } from "@/store/auth-store"
import { EMPTY_PROGRESS, useProgressStore } from "@/store/progress-store"
import { cn } from "cn"

interface AchievementItem {
  slug: string
  title: string
  description: string
  icon: string
  xp_reward: number
  unlocked: boolean
  unlocked_at: string | null
}

interface XPEventItem {
  id: string
  event_type: string
  reference_id: string
  xp_amount: number
  created_at: string
}

interface GamificationSummary {
  total_xp: number
  current_level: number
  xp_into_level: number
  xp_for_next_level: number
  current_streak: number
  longest_streak: number
  completed_lessons_count: number
  achievements: AchievementItem[]
  recent_xp_events: XPEventItem[]
  daily_challenge: {
    title: string
    description: string
    href: string
    xp_reward: number
  }
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "")

const SKILL_NODES = [
  { id: "foundations", title: "ML Foundations", reqLessons: 0, href: "/courses/ml-foundations" },
  { id: "supervised", title: "Supervised Learning", reqLessons: 2, href: "/experiments" },
  { id: "unsupervised", title: "Unsupervised Learning", reqLessons: 3, href: "/experiments" },
  { id: "optimization", title: "Optimization", reqLessons: 4, href: "/experiments" },
  { id: "neural", title: "Neural Networks", reqLessons: 6, href: "/courses" },
]

function AchievementIcon({ name, unlocked }: { name: string; unlocked: boolean }) {
  const cls = cn("size-5", unlocked ? "text-amber-500" : "text-muted-foreground/50")
  if (name === "flame") return <Flame className={cls} />
  if (name === "compass") return <Compass className={cls} />
  if (name === "award") return <Award className={cls} />
  if (name === "trophy") return <Trophy className={cls} />
  return <Sparkles className={cls} />
}

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user)
  const tokens = useAuthStore((state) => state.tokens)
  const byUser = useProgressStore((state) => state.byUser)
  const progress = user ? (byUser[user.id] ?? EMPTY_PROGRESS) : EMPTY_PROGRESS

  const [courses, setCourses] = React.useState<CourseSummary[]>([])
  const [summary, setSummary] = React.useState<GamificationSummary | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let active = true
    fetchManifest()
      .then((manifest) => {
        if (active) setCourses(manifest.courses)
      })
      .catch(() => {
        if (active) setError("Could not load courses. Make sure apps/api is running on port 8000.")
      })
    return () => {
      active = false
    }
  }, [])

  React.useEffect(() => {
    const token = tokens?.access_token
    if (!token) return
    let active = true
    fetch(`${API_BASE_URL}/gamification/summary`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((res) => (res.ok ? (res.json() as Promise<GamificationSummary>) : null))
      .then((data) => {
        if (active && data) setSummary(data)
      })
      .catch(() => {
        // Keep cached progress visible if offline
      })
    return () => {
      active = false
    }
  }, [tokens?.access_token, progress.completedLessons.length])

  const totalXp = summary?.total_xp ?? progress.xp
  const level = summary?.current_level ?? progress.level
  const xpIntoLevel = summary?.xp_into_level ?? totalXp % 100
  const xpForNext = summary?.xp_for_next_level ?? 100
  const currentStreak = summary?.current_streak ?? progress.currentStreak
  const longestStreak = summary?.longest_streak ?? progress.longestStreak
  const completedCount = summary?.completed_lessons_count ?? progress.completedLessons.length
  const totalLessons = courses.reduce((sum, c) => sum + c.lesson_count, 0)
  const levelPct = Math.min(100, Math.round((xpIntoLevel / xpForNext) * 100))

  return (
    <LearnerShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back, {user?.name ?? "Learner"}
          </h1>
          <p className="mt-1.5 text-muted-foreground">
            Track your XP, streaks, achievements, and skill tree as you master machine learning.
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <Sparkles className="size-4 text-indigo-500" />
                Total XP
              </CardDescription>
              <CardTitle className="text-3xl font-bold">{totalXp}</CardTitle>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <Trophy className="size-4 text-amber-500" />
                Level {level}
              </CardDescription>
              <div className="mt-2 space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all"
                    style={{ width: `${levelPct}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {xpIntoLevel} / {xpForNext} XP to Level {level + 1}
                </p>
              </div>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <Flame className="size-4 text-orange-500" />
                Daily Streak
              </CardDescription>
              <CardTitle className="text-3xl font-bold">
                {currentStreak}
                <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                  day{currentStreak === 1 ? "" : "s"} (best {longestStreak})
                </span>
              </CardTitle>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-emerald-500" />
                Lessons Completed
              </CardDescription>
              <CardTitle className="text-3xl font-bold">
                {completedCount}
                {totalLessons > 0 && (
                  <span className="ml-1 text-base font-normal text-muted-foreground">
                    / {totalLessons}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Daily Challenge & Skill Tree */}
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Card className="border-indigo-500/25 bg-gradient-to-br from-indigo-500/10 to-teal-500/5">
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5 font-medium text-indigo-600 dark:text-indigo-300">
                <Target className="size-4" />
                Daily Challenge
              </CardDescription>
              <CardTitle>{summary?.daily_challenge.title ?? "Fit a line under 0.50 MSE"}</CardTitle>
              <CardDescription className="leading-relaxed">
                {summary?.daily_challenge.description ??
                  "Open the Linear Regression playground and tune slope w & bias b with Gradient Descent."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                +{summary?.daily_challenge.xp_reward ?? 30} XP
              </span>
              <Link
                href={summary?.daily_challenge.href ?? "/experiments"}
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-indigo-600 text-white hover:bg-indigo-500"
                )}
              >
                Try Challenge
                <ArrowRight className="size-4" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Skill Tree</CardTitle>
              <CardDescription>Complete lessons to unlock new ML domains.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-3">
                {SKILL_NODES.map((node, idx) => {
                  const unlocked = completedCount >= node.reqLessons
                  return (
                    <React.Fragment key={node.id}>
                      <Link
                        href={unlocked ? node.href : "#"}
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                          unlocked
                            ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300"
                            : "pointer-events-none border-border bg-muted/40 text-muted-foreground"
                        )}
                      >
                        {unlocked ? (
                          <CheckCircle2 className="size-3.5 text-emerald-500" />
                        ) : (
                          <Lock className="size-3.5" />
                        )}
                        {node.title}
                      </Link>
                      {idx < SKILL_NODES.length - 1 && (
                        <ArrowRight className="size-3.5 text-muted-foreground/50" />
                      )}
                    </React.Fragment>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Achievements & Recent XP */}
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Achievements</CardTitle>
              <CardDescription>
                {summary
                  ? `${summary.achievements.filter((a) => a.unlocked).length} of ${summary.achievements.length} unlocked`
                  : "Synced when connected to the Open ML API."}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {(summary?.achievements ?? []).map((ach) => (
                <div
                  key={ach.slug}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3.5 transition-colors",
                    ach.unlocked
                      ? "border-amber-500/35 bg-amber-500/5"
                      : "border-border bg-muted/20 opacity-65"
                  )}
                >
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-background shadow-xs">
                    <AchievementIcon name={ach.icon} unlocked={ach.unlocked} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{ach.title}</p>
                      <span className="shrink-0 font-mono text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                        +{ach.xp_reward} XP
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{ach.description}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent XP Activity</CardTitle>
              <CardDescription>Append-only ledger of earned XP.</CardDescription>
            </CardHeader>
            <CardContent>
              {summary && summary.recent_xp_events.length > 0 ? (
                <ul className="divide-y divide-border/60">
                  {summary.recent_xp_events.map((ev) => (
                    <li key={ev.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium capitalize">
                          {ev.event_type.replace(/_/g, " ")}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {ev.reference_id}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        +{ev.xp_amount} XP
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Complete your first lesson to start earning XP!
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Courses */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Available Courses</h2>
            <Link
              href="/courses"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              View catalog
              <ArrowRight className="size-4" />
            </Link>
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {courses.map((course) => (
              <Card key={course.id} className="justify-between">
                <CardHeader>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-600 capitalize dark:text-indigo-300">
                      {course.difficulty}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3.5" />
                      {course.estimated_hours}h
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <BookOpen className="size-3.5" />
                      {course.lesson_count} lessons
                    </span>
                  </div>
                  <CardTitle>{course.title}</CardTitle>
                  <CardDescription className="leading-relaxed">
                    {course.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href={`/courses/${course.id}`}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "bg-indigo-600 text-white hover:bg-indigo-500"
                    )}
                  >
                    Open course
                    <ArrowRight className="size-4" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </LearnerShell>
  )
}
