"use client"

import Dexie, { type Table } from "dexie"
import type {
  Course,
  CurriculumManifest,
  LessonDetailResponse,
} from "@/lib/curriculum-api"

export interface CachedManifestRecord {
  id: "manifest"
  data: CurriculumManifest
  cachedAt: number
}

export interface CachedCourseRecord {
  id: string
  data: Course
  cachedAt: number
}

export interface CachedLessonRecord {
  key: string
  courseId: string
  lessonId: string
  data: LessonDetailResponse
  cachedAt: number
}

class OpenMLOfflineDB extends Dexie {
  manifests!: Table<CachedManifestRecord, string>
  courses!: Table<CachedCourseRecord, string>
  lessons!: Table<CachedLessonRecord, string>

  constructor() {
    super("openml-offline-cache")
    this.version(1).stores({
      manifests: "id, cachedAt",
      courses: "id, cachedAt",
      lessons: "key, courseId, cachedAt",
    })
  }
}

let dbInstance: OpenMLOfflineDB | null = null

export function getOfflineDB(): OpenMLOfflineDB | null {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null
  }
  if (!dbInstance) {
    dbInstance = new OpenMLOfflineDB()
  }
  return dbInstance
}

export async function cacheManifest(data: CurriculumManifest): Promise<void> {
  const db = getOfflineDB()
  if (!db) return
  await db.manifests.put({ id: "manifest", data, cachedAt: Date.now() })
}

export async function getCachedManifest(): Promise<CurriculumManifest | null> {
  const db = getOfflineDB()
  if (!db) return null
  const record = await db.manifests.get("manifest")
  return record?.data ?? null
}

export async function cacheCourse(data: Course): Promise<void> {
  const db = getOfflineDB()
  if (!db) return
  await db.courses.put({ id: data.id, data, cachedAt: Date.now() })
}

export async function getCachedCourse(courseId: string): Promise<Course | null> {
  const db = getOfflineDB()
  if (!db) return null
  const record = await db.courses.get(courseId)
  return record?.data ?? null
}

export async function cacheLesson(
  courseId: string,
  lessonId: string,
  data: LessonDetailResponse
): Promise<void> {
  const db = getOfflineDB()
  if (!db) return
  await db.lessons.put({
    key: `${courseId}:${lessonId}`,
    courseId,
    lessonId,
    data,
    cachedAt: Date.now(),
  })
}

export async function getCachedLesson(
  courseId: string,
  lessonId: string
): Promise<LessonDetailResponse | null> {
  const db = getOfflineDB()
  if (!db) return null
  const record = await db.lessons.get(`${courseId}:${lessonId}`)
  return record?.data ?? null
}
