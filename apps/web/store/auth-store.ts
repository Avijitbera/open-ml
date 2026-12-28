"use client"

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

export type UserRole = "learner" | "educator" | "admin"

/** Mirrors openml_schemas.User (generated in packages/shared-types/src/generated.ts). */
export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  is_active: boolean
  created_at: string
  updated_at?: string | null
}

/** Mirrors openml_schemas.TokenResponse. */
export interface AuthTokens {
  access_token: string
  refresh_token?: string | null
  token_type: string
  expires_in: number
}

interface AuthApiResponse {
  user: AuthUser
  tokens: AuthTokens
}

interface LoginPayload {
  email: string
  password: string
}

interface SignupPayload {
  name: string
  email: string
  password: string
}

interface AuthState {
  user: AuthUser | null
  tokens: AuthTokens | null
  isLoading: boolean
  error: string | null
  hasHydrated: boolean
  setHasHydrated: (value: boolean) => void
  clearError: () => void
  login: (payload: LoginPayload) => Promise<boolean>
  signup: (payload: SignupPayload) => Promise<boolean>
  logout: () => Promise<void>
  fetchMe: () => Promise<AuthUser | null>
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "")

async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string | Array<{ msg?: string }> }
    if (typeof body.detail === "string") return body.detail
    if (Array.isArray(body.detail) && body.detail[0]?.msg) return body.detail[0].msg
  } catch {
    // ignore JSON parse failures
  }
  return fallback
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      tokens: null,
      isLoading: false,
      error: null,
      hasHydrated: false,

      setHasHydrated: (value) => set({ hasHydrated: value }),

      clearError: () => set({ error: null }),

      login: async ({ email, password }) => {
        const normalized = email.trim().toLowerCase()
        if (!normalized || !password) {
          set({ error: "Please enter both email and password." })
          return false
        }

          set({ isLoading: true, error: null })
          try {
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: normalized, password }),
            })

            if (!response.ok) {
              const message = await extractErrorMessage(response, "Invalid email or password.")
              set({ isLoading: false, error: message })
              return false
            }

            const data = (await response.json()) as AuthApiResponse
            set({ user: data.user, tokens: data.tokens, isLoading: false, error: null })
            return true
          } catch {
            set({
              isLoading: false,
              error: "Unable to reach the Open ML API. Make sure the backend server is running.",
            })
            return false
          }
        },

        signup: async ({ name, email, password }) => {
          const trimmedName = name.trim()
          const normalized = email.trim().toLowerCase()

          if (!trimmedName) {
            set({ error: "Please enter your full name." })
            return false
          }
          if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
            set({ error: "Please enter a valid email address." })
            return false
          }
          if (password.length < 8) {
            set({ error: "Password must be at least 8 characters long." })
            return false
          }

            set({ isLoading: true, error: null })
            try {
              const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: trimmedName, email: normalized, password }),
              })

              if (!response.ok) {
                const message = await extractErrorMessage(
                  response,
                  "Could not create account. Please try again."
                )
                set({ isLoading: false, error: message })
                return false
              }

              const data = (await response.json()) as AuthApiResponse
              set({ user: data.user, tokens: data.tokens, isLoading: false, error: null })
              return true
            } catch {
              set({
                isLoading: false,
                error: "Unable to reach the Open ML API. Make sure the backend server is running.",
              })
              return false
            }
          },

            logout: async () => {
              try {
                await fetch(`${API_BASE_URL}/auth/logout`, { method: "POST" })
              } catch {
                // Always clear local auth state even if the API is unreachable.
              }
              set({ user: null, tokens: null, error: null })
            },

      fetchMe: async () => {
              const accessToken = get().tokens?.access_token
              if (!accessToken) return null

              try {
                const response = await fetch(`${API_BASE_URL}/auth/me`, {
                  headers: { Authorization: `Bearer ${accessToken}` },
                })
                if (!response.ok) {
                  set({ user: null, tokens: null })
                  return null
                }
                const user = (await response.json()) as AuthUser
                set({ user })
                return user
              } catch {
                return get().user
              }
            },
          }),
    {
      name: "openml-auth",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        tokens: state.tokens,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    }
  )
)
