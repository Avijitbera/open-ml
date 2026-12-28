"use client"

import Link from "next/link"
import { LogOut, User as UserIcon } from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { Button, buttonVariants } from "@/components/ui/button"
import { useAuthStore } from "@/store/auth-store"
import { cn } from "cn"

export function SiteHeader() {
  const user = useAuthStore((state) => state.user)
  const hasHydrated = useAuthStore((state) => state.hasHydrated)
  const logout = useAuthStore((state) => state.logout)

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <BrandLogo />

        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <Link href="/#features" className="transition-colors hover:text-foreground">
            Features
          </Link>
          <Link href="/#modes" className="transition-colors hover:text-foreground">
            Product Modes
          </Link>
          <Link href="/#workflow" className="transition-colors hover:text-foreground">
            How It Works
          </Link>
          <a
            href="https://github.com/Avijitbera/open-ml"
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-foreground"
          >
            GitHub
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          {!hasHydrated ? (
            <div className="h-9 w-32 animate-pulse rounded-md bg-muted" />
          ) : user ? (
            <>
              <span className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium sm:inline-flex">
                <UserIcon className="size-3.5 text-indigo-500" />
                {user.name}
              </span>
              <Button variant="outline" size="sm" onClick={logout}>
                <LogOut className="size-3.5" />
                Log out
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "bg-indigo-600 text-white hover:bg-indigo-500"
                )}
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
