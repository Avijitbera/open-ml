"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Loader2, Sparkles } from "lucide-react"
import { LinearRegressionPlayground } from "@/components/experiments/linear-regression-playground"
import { LearnerShell } from "@/components/learner-shell"
import { LessonContent } from "@/components/lesson-content"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  fetchCourse,
  fetchLesson,
  type Course,
  type LessonDetailResponse,
} from "@/lib/curriculum-api"
import { useAuthStore } from "@/store/auth-store"
import { makeLessonKey, useProgressStore } from "@/store/progress-store"
import { cn } from "cn"

export default function LessonPage() {
  const params = useParams<{ courseId: string; lessonId: string }>()
  const { courseId, lessonId } = params

  const user = useAuthStore((state) => state.user)
  const tokens = useAuthStore((state) => state.tokens)
  const byUser = useProgressStore((state) => state.byUser)
  const completeLesson = useProgressStore((state) => state.completeLesson)

  const lessonKey = makeLessonKey(courseId, lessonId)
  const isCompleted = user
    ? (byUser[user.id]?.completedLessons.includes(lessonKey) ?? false)
    : false

  const [course, setCourse] = React.useState<Course | null>(null)
  const [detail, setDetail] = React.useState<LessonDetailResponse | null>(null)
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const loading = loadedKey !== lessonKey

  React.useEffect(() => {
    let active = true
    Promise.all([fetchCourse(courseId), fetchLesson(courseId, lessonId)])
      .then(([courseData, lessonData]) => {
        if (!active) return
        setCourse(courseData)
        setDetail(lessonData)
        setError(null)
        setLoadedKey(lessonKey)
      })
      .catch(() => {
        if (!active) return
        setError("Could not load this lesson.")
        setLoadedKey(lessonKey)
      })
    return () => {
      active = false
    }
  }, [courseId, lessonId, lessonKey])

  const orderedLessons = React.useMemo(() => {
    if (!course) return []
    return course.modules
      .slice()
      .sort((a, b) => a.order - b.order)
      .flatMap((mod) => mod.lessons.slice().sort((a, b) => a.order - b.order))
  }, [course])

  const currentIndex = orderedLessons.findIndex((item) => item.id === lessonId)
  const prevLesson = currentIndex > 0 ? orderedLessons[currentIndex - 1] : null
  const nextLesson =
    currentIndex >= 0 && currentIndex < orderedLessons.length - 1
      ? orderedLessons[currentIndex + 1]
      : null

  return (
    <LearnerShell>
      <div className="space-y-6">
        <Link
          href={`/courses/${courseId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to {course?.title ?? "course"}
        </Link>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-6 animate-spin text-indigo-500" />
          </div>
        ) : error || !detail ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error ?? "Lesson not found."}
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center gap-3 border-b border-border/60 pb-4 text-xs text-muted-foreground">
              <span className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 capitalize">
                {detail.lesson.type}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                {detail.lesson.estimated_minutes} min read
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
                <Sparkles className="size-3.5" />+{detail.lesson.xp_reward} XP
              </span>
            </div>

            <LessonContent content={detail.content} />

            {courseId === "ml-foundations" && lessonId === "linear-regression-intuition" && (
              <div className="pt-2">
                <LinearRegressionPlayground />
              </div>
            )}

            <div className="flex flex-col gap-4 border-t border-border/60 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <Button
                disabled={isCompleted || !user}
                onClick={() => {
                  if (user) {
                    void completeLesson(
                      user.id,
                      courseId,
                      lessonId,
                      detail.lesson.xp_reward,
                      tokens?.access_token
                    )
                  }
                }}
                className={cn(
                  isCompleted
                    ? "bg-emerald-600 text-white hover:bg-emerald-600"
                    : "bg-indigo-600 text-white hover:bg-indigo-500"
                )}
              >
                <CheckCircle2 className="size-4" />
                {isCompleted ? "Lesson completed" : `Mark complete (+${detail.lesson.xp_reward} XP)`}
              </Button>

              <div className="flex items-center gap-2">
                {prevLesson && (
                  <Link
                    href={`/courses/${courseId}/${prevLesson.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    <ArrowLeft className="size-4" />
                    Previous
                  </Link>
                )}
                {nextLesson && (
                  <Link
                    href={`/courses/${courseId}/${nextLesson.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Next lesson
                    <ArrowRight className="size-4" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </LearnerShell>
  )
}
