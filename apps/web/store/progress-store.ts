"use client"

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

interface UserProgress {
  completedLessons: string[]
  xp: number
  level: number
  currentStreak: number
  longestStreak: number
}

interface ProgressApiResponse {
  total_xp: number
  current_level: number
  current_streak: number
  longest_streak: number
  completed_lessons: string[]
}

interface CompleteLessonApiResponse {
  already_completed: boolean
  xp_awarded: number
  progress: ProgressApiResponse
}

interface ProgressState {
  byUser: Record<string, UserProgress>
  hasHydrated: boolean
  isSyncing: boolean
  setHasHydrated: (value: boolean) => void
  loadProgress: (userId: string, accessToken: string) => Promise<void>
  completeLesson: (
    userId: string,
    courseId: string,
    lessonId: string,
    xpReward: number,
    accessToken?: string | null
  ) => Promise<void>
  isLessonComplete: (userId: string, lessonKey: string) => boolean
  getUserProgress: (userId: string) => UserProgress
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "")

export const EMPTY_PROGRESS: UserProgress = {
  completedLessons: [],
  xp: 0,
  level: 1,
  currentStreak: 0,
  longestStreak: 0,
}

export const makeLessonKey = (courseId: string, lessonId: string) => `${courseId}:${lessonId}`

function fromApi(data: ProgressApiResponse): UserProgress {
  return {
    completedLessons: data.completed_lessons,
    xp: data.total_xp,
    level: data.current_level,
    currentStreak: data.current_streak,
    longestStreak: data.longest_streak,
  }
}

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      byUser: {},
      hasHydrated: false,
      isSyncing: false,

      setHasHydrated: (value) => set({ hasHydrated: value }),

      loadProgress: async (userId, accessToken) => {
        if (!accessToken) return
        set({ isSyncing: true })
        try {
          const res = await fetch(`${API_BASE_URL}/progress`, {
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: "no-store",
          })
          if (!res.ok) {
            set({ isSyncing: false })
            return
          }
          const data = (await res.json()) as ProgressApiResponse
          set({
            byUser: { ...get().byUser, [userId]: fromApi(data) },
            isSyncing: false,
          })
        } catch {
          // Keep cached local progress if API is temporarily unreachable.
          set({ isSyncing: false })
        }
      },

      completeLesson: async (userId, courseId, lessonId, xpReward, accessToken) => {
        const lessonKey = makeLessonKey(courseId, lessonId)
        const current = get().byUser[userId] ?? EMPTY_PROGRESS

        // Optimistic local update for snappy UX / offline support
        if (!current.completedLessons.includes(lessonKey)) {
          const nextXp = current.xp + xpReward
          set({
            byUser: {
              ...get().byUser,
              [userId]: {
                ...current,
                completedLessons: [...current.completedLessons, lessonKey],
                xp: nextXp,
                level: Math.floor(nextXp / 100) + 1,
              },
            },
          })
        }

        if (!accessToken) return

        try {
          const res = await fetch(`${API_BASE_URL}/progress/lessons/complete`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ course_id: courseId, lesson_id: lessonId }),
          })
          if (!res.ok) return
          const data = (await res.json()) as CompleteLessonApiResponse
          set({
            byUser: {
              ...get().byUser,
              [userId]: fromApi(data.progress),
            },
          })
        } catch {
          // Keep optimistic local progress until next online sync.
        }
      },

      isLessonComplete: (userId, lessonKey) => {
        const current = get().byUser[userId]
        return current ? current.completedLessons.includes(lessonKey) : false
      },

      getUserProgress: (userId) => get().byUser[userId] ?? EMPTY_PROGRESS,
    }),
    {
      name: "openml-progress",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ byUser: state.byUser }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    }
  )
)
