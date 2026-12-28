"use client"

import * as React from "react"
import katex from "katex"

function MathBlock({ tex, displayMode }: { tex: string; displayMode: boolean }) {
  const html = React.useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode,
        throwOnError: false,
        strict: "ignore",
      })
    } catch {
      return null
    }
  }, [tex, displayMode])

  if (html === null) {
    return (
      <span className="font-mono text-[0.9em] text-indigo-700 dark:text-indigo-300">{tex}</span>
    )
  }

  if (displayMode) {
    return (
      <div
        className="my-5 overflow-x-auto rounded-lg border border-indigo-500/20 bg-indigo-500/5 px-5 py-4 text-center"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    )
  }

  return (
    <span className="inline-block align-baseline" dangerouslySetInnerHTML={{ __html: html }} />
  )
}

function renderInline(text: string): React.ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\$[^$]+\$)/g
  const parts = text.split(pattern)

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {renderInline(part.slice(2, -2))}
        </strong>
      )
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={idx} className="italic">
          {renderInline(part.slice(1, -1))}
        </em>
      )
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.startsWith("$") && part.endsWith("$")) {
      return <MathBlock key={idx} tex={part.slice(1, -1)} displayMode={false} />
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>
  })
}

function splitTableRow(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim())
}

export function LessonContent({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n")
  const blocks: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const rawLine = lines[i]
    const line = rawLine.trim()

    if (!line) {
      i += 1
      continue
    }

    // Fenced code block: ```lang ... ```
    if (line.startsWith("```")) {
      const lang = line.slice(3).trim()
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i])
        i += 1
      }
      i += 1 // skip closing ```
      blocks.push(
        <div
          key={`code-${i}`}
          className="my-5 overflow-hidden rounded-xl border border-border bg-slate-950"
        >
          {lang && (
            <div className="border-b border-slate-800 bg-slate-900/80 px-4 py-1.5 font-mono text-[11px] text-slate-400 uppercase">
              {lang}
            </div>
          )}
          <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-100 sm:text-sm">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>
      )
      continue
    }

    // Display math block: $$ ... $$
    if (line === "$$") {
      const mathLines: string[] = []
      i += 1
      while (i < lines.length && lines[i].trim() !== "$$") {
        mathLines.push(lines[i])
        i += 1
      }
      i += 1 // skip closing $$
      blocks.push(<MathBlock key={`math-${i}`} tex={mathLines.join("\n").trim()} displayMode />)
      continue
    }

    // Markdown table: | h1 | h2 | \n | --- | --- | \n | r1 | r2 |
    if (
      line.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|?\s*[-:]+(\s*\|\s*[-:]+)+\s*\|?$/.test(lines[i + 1].trim())
    ) {
      const headers = splitTableRow(line)
      i += 2 // skip header + separator
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i].trim()))
        i += 1
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-5 overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="px-4 py-2.5 font-semibold text-foreground">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-4 py-2.5 text-muted-foreground">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={`h1-${i}`} className="mb-4 text-3xl font-bold tracking-tight">
          {renderInline(line.slice(2))}
        </h1>
      )
      i += 1
      continue
    }

    if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={`h2-${i}`} className="mt-8 mb-3 text-xl font-semibold tracking-tight">
          {renderInline(line.slice(3))}
        </h2>
      )
      i += 1
      continue
    }

    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={`h3-${i}`} className="mt-6 mb-2 text-lg font-semibold">
          {renderInline(line.slice(4))}
        </h3>
      )
      i += 1
      continue
    }

    if (line.startsWith("- ")) {
      const items: string[] = []
      while (i < lines.length && lines[i].trim().startsWith("- ")) {
        items.push(lines[i].trim().slice(2))
        i += 1
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-4 list-disc space-y-2 pl-6 text-muted-foreground">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      )
      continue
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""))
        i += 1
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-4 list-decimal space-y-2 pl-6 text-muted-foreground">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      )
      continue
    }

    blocks.push(
      <p key={`p-${i}`} className="my-3.5 leading-relaxed text-muted-foreground">
        {renderInline(line)}
      </p>
    )
    i += 1
  }

  return <article className="max-w-3xl">{blocks}</article>
}
