"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Sparkles,
} from "lucide-react"
import { LearnerShell } from "@/components/learner-shell"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { fetchCourse, type Course } from "@/lib/curriculum-api"
import { useAuthStore } from "@/store/auth-store"
import { makeLessonKey, useProgressStore } from "@/store/progress-store"
import { cn } from "cn"

export default function CourseDetailPage() {
  const params = useParams<{ courseId: string }>()
  const courseId = params.courseId
  const user = useAuthStore((state) => state.user)
  const byUser = useProgressStore((state) => state.byUser)
  const completed = React.useMemo(
    () => (user ? (byUser[user.id]?.completedLessons ?? []) : []),
    [user, byUser]
  )

  const [course, setCourse] = React.useState<Course | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let active = true
    fetchCourse(courseId)
      .then((data) => {
        if (active) setCourse(data)
      })
      .catch(() => {
        if (active) setError("Could not load this course.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [courseId])

  const orderedModules = React.useMemo(
    () => (course ? course.modules.slice().sort((a, b) => a.order - b.order) : []),
    [course]
  )

  const orderedLessons = React.useMemo(
    () => orderedModules.flatMap((m) => m.lessons.slice().sort((a, b) => a.order - b.order)),
    [orderedModules]
  )

  const doneCount = course
    ? orderedLessons.filter((l) => completed.includes(makeLessonKey(course.id, l.id))).length
    : 0
  const totalLessons = orderedLessons.length
  const totalXp = orderedLessons.reduce((sum, l) => sum + l.xp_reward, 0)
  const pct = totalLessons > 0 ? Math.min(100, Math.round((doneCount / totalLessons) * 100)) : 0
  const nextLesson =
    course && orderedLessons.length > 0
      ? (orderedLessons.find((l) => !completed.includes(makeLessonKey(course.id, l.id))) ??
        orderedLessons[0])
      : null

  return (
    <LearnerShell>
      <div className="space-y-6">
        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to courses
        </Link>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-6 animate-spin text-indigo-500" />
          </div>
        ) : error || !course ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error ?? "Course not found."}
          </div>
        ) : (
          <div className="space-y-6">
            <Card className="border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 to-teal-500/5">
              <CardHeader>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-600 capitalize dark:text-indigo-300">
                    {course.difficulty}
                  </span>
                  <span className="rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-xs font-medium text-muted-foreground capitalize">
                    {course.category.replace(/-/g, " ")}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3.5" />
                    {course.estimated_hours}h
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <BookOpen className="size-3.5" />
                    {totalLessons} lessons
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    <Sparkles className="size-3.5" />
                    {totalXp} XP total
                  </span>
                </div>

                <CardTitle className="text-3xl font-bold tracking-tight">{course.title}</CardTitle>
                <CardDescription className="max-w-2xl text-sm leading-relaxed">
                  {course.description}
                </CardDescription>

                {course.prerequisites.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-muted-foreground">
                    <span>Prerequisites:</span>
                    {course.prerequisites.map((pre) => (
                      <Link
                        key={pre}
                        href={`/courses/${pre}`}
                        className="rounded-full border border-border bg-background px-2.5 py-0.5 font-medium text-foreground transition-colors hover:border-indigo-500/50"
                      >
                        {pre}
                      </Link>
                    ))}
                  </div>
                )}
              </CardHeader>

              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Course progress</span>
                    <span className="font-mono">
                      {doneCount} / {totalLessons} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full max-w-md overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        pct === 100
                          ? "bg-emerald-500"
                          : "bg-gradient-to-r from-indigo-500 to-teal-400"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {nextLesson && (
                  <Link
                    href={`/courses/${course.id}/${nextLesson.id}`}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "shrink-0 bg-indigo-600 text-white hover:bg-indigo-500"
                    )}
                  >
                    {doneCount === 0
                      ? "Start first lesson"
                      : doneCount >= totalLessons
                        ? "Review from start"
                        : "Continue next lesson"}
                    <ArrowRight className="size-4" />
                  </Link>
                )}
              </CardContent>
            </Card>

            <div className="space-y-5">
              {orderedModules.map((mod) => {
                const modLessons = mod.lessons.slice().sort((a, b) => a.order - b.order)
                const modDone = modLessons.filter((l) =>
                  completed.includes(makeLessonKey(course.id, l.id))
                ).length
                return (
                  <Card key={mod.id}>
                    <CardHeader className="flex flex-row items-start justify-between gap-4">
                      <div>
                        <CardTitle className="text-lg">{mod.title}</CardTitle>
                        {mod.description && <CardDescription>{mod.description}</CardDescription>}
                      </div>
                      <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {modDone}/{modLessons.length}
                      </span>
                    </CardHeader>
                    <CardContent className="divide-y divide-border/60">
                      {modLessons.map((lesson) => {
                        const done = completed.includes(makeLessonKey(course.id, lesson.id))
                        return (
                          <Link
                            key={lesson.id}
                            href={`/courses/${course.id}/${lesson.id}`}
                            className="flex items-center justify-between gap-4 py-3 transition-colors first:pt-0 last:pb-0 hover:text-indigo-600 dark:hover:text-indigo-400"
                          >
                            <div className="flex items-center gap-3">
                              {done ? (
                                <CheckCircle2 className="size-5 shrink-0 text-emerald-500" />
                              ) : (
                                <Circle className="size-5 shrink-0 text-muted-foreground/60" />
                              )}
                              <div>
                                <p className="text-sm font-medium">{lesson.title}</p>
                                <p className="text-xs text-muted-foreground capitalize">
                                  {lesson.type}
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="size-3.5" />
                                {lesson.estimated_minutes}m
                              </span>
                              <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                                <Sparkles className="size-3.5" />+{lesson.xp_reward} XP
                              </span>
                            </div>
                          </Link>
                        )
                      })}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </LearnerShell>
  )
}
