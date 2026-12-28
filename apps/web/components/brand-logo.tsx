import Link from "next/link"
import { cn } from "cn"

interface BrandLogoProps {
  className?: string
  showText?: boolean
  size?: number
}

export function BrandLogo({
  className,
  showText = true,
  size = 32,
}: BrandLogoProps) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/favicon.svg"
        alt="Open ML"
        width={size}
        height={size}
        className="shrink-0 rounded-lg"
      />
      {showText && <span className="text-lg font-bold tracking-tight">Open ML</span>}
    </Link>
  )
}
