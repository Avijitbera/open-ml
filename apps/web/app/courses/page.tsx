"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Search,
  X,
} from "lucide-react"
import { LearnerShell } from "@/components/learner-shell"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { fetchManifest, type CourseSummary, type DifficultyLevel } from "@/lib/curriculum-api"
import { useAuthStore } from "@/store/auth-store"
import { useProgressStore } from "@/store/progress-store"
import { cn } from "cn"

type DifficultyFilter = "all" | DifficultyLevel
type StatusFilter = "all" | "not_started" | "in_progress" | "completed"
type SortOption = "recommended" | "shortest" | "most_lessons" | "progress"

const DIFFICULTY_FILTERS: Array<{ id: DifficultyFilter; label: string }> = [
  { id: "all", label: "All Levels" },
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
]

export default function CoursesPage() {
  const user = useAuthStore((state) => state.user)
  const byUser = useProgressStore((state) => state.byUser)
  const completedLessons = React.useMemo(
    () => (user ? (byUser[user.id]?.completedLessons ?? []) : []),
    [user, byUser]
  )

  const [courses, setCourses] = React.useState<CourseSummary[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState("")
  const [difficulty, setDifficulty] = React.useState<DifficultyFilter>("all")
  const [category, setCategory] = React.useState<string>("all")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")
  const [sortBy, setSortBy] = React.useState<SortOption>("recommended")

  React.useEffect(() => {
    let active = true
    fetchManifest()
      .then((manifest) => {
        if (active) setCourses(manifest.courses)
      })
      .catch(() => {
        if (active) setError("Unable to load courses. Make sure apps/api is running on port 8000.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const categories = React.useMemo(
    () => Array.from(new Set(courses.map((c) => c.category))),
    [courses]
  )

  const enriched = React.useMemo(() => {
    return courses.map((course) => {
      const doneCount = completedLessons.filter((k) => k.startsWith(`${course.id}:`)).length
      const pct =
        course.lesson_count > 0
          ? Math.min(100, Math.round((doneCount / course.lesson_count) * 100))
          : 0
      const status: Exclude<StatusFilter, "all"> =
        doneCount === 0
          ? "not_started"
          : doneCount >= course.lesson_count && course.lesson_count > 0
            ? "completed"
            : "in_progress"
      return { course, doneCount, pct, status }
    })
  }, [courses, completedLessons])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = enriched.filter(({ course, status }) => {
      if (difficulty !== "all" && course.difficulty !== difficulty) return false
      if (category !== "all" && course.category !== category) return false
      if (statusFilter !== "all" && status !== statusFilter) return false
      if (!q) return true
      return (
        course.title.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        course.tags.some((t) => t.toLowerCase().includes(q))
      )
    })

    if (sortBy === "shortest") {
      return [...list].sort((a, b) => a.course.estimated_hours - b.course.estimated_hours)
    }
    if (sortBy === "most_lessons") {
      return [...list].sort((a, b) => b.course.lesson_count - a.course.lesson_count)
    }
    if (sortBy === "progress") {
      return [...list].sort((a, b) => b.pct - a.pct)
    }
    return list
  }, [enriched, query, difficulty, category, statusFilter, sortBy])

  const hasActiveFilters =
    query.trim() !== "" || difficulty !== "all" || category !== "all" || statusFilter !== "all"

  function resetFilters() {
    setQuery("")
    setDifficulty("all")
    setCategory("all")
    setStatusFilter("all")
    setSortBy("recommended")
  }

  const totalLessons = courses.reduce((sum, c) => sum + c.lesson_count, 0)
  const totalHours = courses.reduce((sum, c) => sum + c.estimated_hours, 0)
  const totalDone = enriched.reduce((sum, item) => sum + item.doneCount, 0)

  return (
    <LearnerShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Course Explorer</h1>
            <p className="mt-1.5 text-muted-foreground">
              Structured, open-source machine learning paths with KaTeX math, code examples, and
              offline caching.
            </p>
          </div>
          {courses.length > 0 && (
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1">
                <GraduationCap className="size-3.5 text-indigo-500" />
                {courses.length} courses
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1">
                <CheckCircle2 className="size-3.5 text-emerald-500" />
                {totalDone} / {totalLessons} lessons done
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1">
                <Clock className="size-3.5 text-amber-500" />
                {totalHours.toFixed(1)}h total
              </span>
            </div>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search courses, categories, or tags..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-xs font-medium capitalize"
              >
                <option value="all">All Topics</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replace(/-/g, " ")}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by progress status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                className="h-10 rounded-md border border-input bg-background px-3 text-xs font-medium"
              >
                <option value="all">All Status</option>
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>

              <select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-10 rounded-md border border-input bg-background px-3 text-xs font-medium"
              >
                <option value="recommended">Recommended</option>
                <option value="shortest">Shortest First</option>
                <option value="most_lessons">Most Lessons</option>
                <option value="progress">Highest Progress</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {DIFFICULTY_FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDifficulty(item.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    difficulty === item.id
                      ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
                      : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <Button variant="ghost" size="xs" onClick={resetFilters}>
                <X className="size-3.5" />
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {/* Course Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-6 animate-spin text-indigo-500" />
          </div>
        ) : error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/20 px-4 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No courses match your current search or filters.
            </p>
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map(({ course, doneCount, pct, status }) => (
              <Card key={course.id} className="justify-between">
                <CardHeader>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-600 capitalize dark:text-indigo-300">
                        {course.difficulty}
                      </span>
                      <span className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground capitalize">
                        {course.category.replace(/-/g, " ")}
                      </span>
                    </div>
                    {status === "completed" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="size-3" />
                        Done
                      </span>
                    )}
                  </div>

                  <CardTitle>{course.title}</CardTitle>
                  <CardDescription className="leading-relaxed">
                    {course.description}
                  </CardDescription>

                  {course.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {course.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" />
                      {course.estimated_hours}h
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="size-3.5" />
                      {course.module_count} modules • {course.lesson_count} lessons
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          status === "completed"
                            ? "bg-emerald-500"
                            : "bg-gradient-to-r from-indigo-500 to-teal-400"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {doneCount} / {course.lesson_count} completed ({pct}%)
                    </p>
                  </div>

                  <Link
                    href={`/courses/${course.id}`}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "w-full",
                      status === "completed"
                        ? "bg-emerald-600 text-white hover:bg-emerald-500"
                        : "bg-indigo-600 text-white hover:bg-indigo-500"
                    )}
                  >
                    {status === "completed"
                      ? "Review course"
                      : status === "in_progress"
                        ? "Continue course"
                        : "Start course"}
                    <ArrowRight className="size-4" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </LearnerShell>
  )
}
