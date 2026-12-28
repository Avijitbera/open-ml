import {
  cacheCourse,
  cacheLesson,
  cacheManifest,
  getCachedCourse,
  getCachedLesson,
  getCachedManifest,
} from "@/lib/offline-db"

export type DifficultyLevel = "beginner" | "intermediate" | "advanced"
export type LessonType = "concept" | "experiment" | "quiz" | "challenge"

export interface LessonSummary {
  id: string
  title: string
  type: LessonType
  order: number
  estimated_minutes: number
  xp_reward: number
}

export interface Lesson extends LessonSummary {
  course_id: string
  module_id: string
  summary: string
  content_path: string
  prerequisites: string[]
  tags: string[]
}

export interface Module {
  id: string
  title: string
  description: string
  order: number
  lessons: LessonSummary[]
}

export interface CourseSummary {
  id: string
  slug: string
  title: string
  description: string
  difficulty: DifficultyLevel
  category: string
  estimated_hours: number
  module_count: number
  lesson_count: number
  tags: string[]
}

export interface Course extends CourseSummary {
  schema_version: string
  prerequisites: string[]
  modules: Module[]
}

export interface CurriculumManifest {
  schema_version: string
  courses: CourseSummary[]
}

export interface LessonDetailResponse {
  lesson: Lesson
  content: string
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "")

export async function fetchManifest(): Promise<CurriculumManifest> {
  try {
    const res = await fetch(`${API_BASE_URL}/curriculum/manifest`, { cache: "no-store" })
    if (!res.ok) throw new Error("Failed to load curriculum manifest.")
    const data = (await res.json()) as CurriculumManifest
    void cacheManifest(data)
    return data
  } catch (err) {
    const cached = await getCachedManifest()
    if (cached) return cached
    throw err
  }
}

export async function fetchCourse(courseId: string): Promise<Course> {
  try {
    const res = await fetch(`${API_BASE_URL}/curriculum/courses/${encodeURIComponent(courseId)}`, {
      cache: "no-store",
    })
    if (!res.ok) throw new Error(`Failed to load course "${courseId}".`)
    const data = (await res.json()) as Course
    void cacheCourse(data)
    return data
  } catch (err) {
    const cached = await getCachedCourse(courseId)
    if (cached) return cached
    throw err
  }
}

export async function fetchLesson(
  courseId: string,
  lessonId: string
): Promise<LessonDetailResponse> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/curriculum/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
      { cache: "no-store" }
    )
    if (!res.ok) throw new Error(`Failed to load lesson "${lessonId}".`)
    const data = (await res.json()) as LessonDetailResponse
    void cacheLesson(courseId, lessonId, data)
    return data
  } catch (err) {
    const cached = await getCachedLesson(courseId, lessonId)
    if (cached) return cached
    throw err
  }
}
