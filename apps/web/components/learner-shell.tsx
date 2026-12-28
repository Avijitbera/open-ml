"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BookOpen,
  Cpu,
  FlaskConical,
  LayoutDashboard,
  Loader2,
  LogOut,
  Sliders,
  User as UserIcon,
} from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import { useAuthStore } from "@/store/auth-store"
import { useProgressStore } from "@/store/progress-store"
import { cn } from "cn"

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/courses", label: "Courses", icon: BookOpen },
  { href: "/experiments", label: "Experiments", icon: FlaskConical },
  { href: "/compute", label: "Compute", icon: Cpu },
  { href: "/studio", label: "Studio", icon: Sliders },
]

export function LearnerShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const user = useAuthStore((state) => state.user)
  const tokens = useAuthStore((state) => state.tokens)
  const hasHydrated = useAuthStore((state) => state.hasHydrated)
  const logout = useAuthStore((state) => state.logout)
  const loadProgress = useProgressStore((state) => state.loadProgress)

  React.useEffect(() => {
    if (hasHydrated && !user) {
      router.replace("/login")
    }
  }, [hasHydrated, user, router])

  React.useEffect(() => {
    if (hasHydrated && user && tokens?.access_token) {
      void loadProgress(user.id, tokens.access_token)
    }
  }, [hasHydrated, user, tokens?.access_token, loadProgress])

  if (!hasHydrated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-indigo-500" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandLogo />
            <nav className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active =
                  pathname === item.href ||
                  (item.href === "/courses" && pathname.startsWith("/courses/"))
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium sm:inline-flex">
              <UserIcon className="size-3.5 text-indigo-500" />
              {user.name}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await logout()
                router.push("/")
              }}
            >
              <LogOut className="size-3.5" />
              Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  )
}
