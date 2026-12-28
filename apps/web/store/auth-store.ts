"use client"

import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

export interface AuthUser {
  id: string
  name: string
  email: string
  createdAt: string
}

interface StoredAccount {
  user: AuthUser
  password: string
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
  accounts: Record<string, StoredAccount>
  isLoading: boolean
  error: string | null
  hasHydrated: boolean
  setHasHydrated: (value: boolean) => void
  clearError: () => void
  /**
   * Temporary local auth implementation until apps/api exposes:
   *   POST /auth/login, POST /auth/register, POST /auth/logout, GET /auth/me
   */
  login: (payload: LoginPayload) => Promise<boolean>
  signup: (payload: SignupPayload) => Promise<boolean>
  logout: () => void
}

const normalizeEmail = (email: string) => email.trim().toLowerCase()

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accounts: {},
      isLoading: false,
      error: null,
      hasHydrated: false,

      setHasHydrated: (value) => set({ hasHydrated: value }),

      clearError: () => set({ error: null }),

      login: async ({ email, password }) => {
        const normalized = normalizeEmail(email)
        set({ isLoading: true, error: null })
        await wait(300)

        if (!normalized || !password) {
          set({ isLoading: false, error: "Please enter both email and password." })
          return false
        }

        const existing = get().accounts[normalized]
        if (!existing || existing.password !== password) {
          set({
            isLoading: false,
            error: "Invalid email or password. Need an account? Sign up first.",
          })
          return false
        }

        set({ user: existing.user, isLoading: false, error: null })
        return true
      },

      signup: async ({ name, email, password }) => {
        const trimmedName = name.trim()
        const normalized = normalizeEmail(email)
        set({ isLoading: true, error: null })
        await wait(350)

        if (!trimmedName) {
          set({ isLoading: false, error: "Please enter your full name." })
          return false
        }
        if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
          set({ isLoading: false, error: "Please enter a valid email address." })
          return false
        }
        if (password.length < 8) {
          set({
            isLoading: false,
            error: "Password must be at least 8 characters long.",
          })
          return false
        }

        const accounts = get().accounts
        if (accounts[normalized]) {
          set({
            isLoading: false,
            error: "An account with this email already exists. Please log in.",
          })
          return false
        }

        const user: AuthUser = {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `usr_${Date.now()}`,
          name: trimmedName,
          email: normalized,
          createdAt: new Date().toISOString(),
        }

        set({
          user,
          accounts: {
            ...accounts,
            [normalized]: { user, password },
          },
          isLoading: false,
          error: null,
        })
        return true
      },

      logout: () => set({ user: null, error: null }),
    }),
    {
      name: "openml-auth",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accounts: state.accounts,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
    }
  )
)
