"use client"

import { ArrowDown } from "lucide-react"

import type { Activation, ActivationStepKey } from "@/lib/api/activation"
import { formatNumber, formatPct } from "@/lib/format"
import { cn } from "@/lib/utils"

/**
 * Horizontal funnel: one bar per step (width = % of signups) with its count,
 * and the drop-off from the previous step; the largest drop is highlighted.
 */
export function FunnelBars({
  data,
  selected,
  onSelect,
}: {
  data: Activation
  selected: ActivationStepKey | null
  onSelect: (step: ActivationStepKey) => void
}) {
  const steps = data.totals.steps
  const drops = steps.map((step, i) => (i === 0 ? 0 : steps[i - 1].count - step.count))
  const worst = drops.reduce((best, drop, i) => (drop > drops[best] ? i : best), 0)

  return (
    <ol className="grid gap-3">
      {steps.map((step, i) => {
        const label = data.steps.find((s) => s.key === step.key)?.label ?? step.key
        const width = step.pct_of_signups ?? 0
        const drop = drops[i]
        const isWorst = i === worst && drop > 0
        const lostPct =
          step.pct_of_previous === null ? null : Math.round((100 - step.pct_of_previous) * 10) / 10

        return (
          <li key={step.key}>
            <button
              type="button"
              onClick={() => onSelect(step.key)}
              aria-pressed={selected === step.key}
              className={cn(
                "group grid w-full gap-2 rounded-md border px-4 py-3 text-left transition-colors hover:bg-muted/50",
                selected === step.key && "border-primary bg-muted/50",
                isWorst && selected !== step.key && "border-destructive/40"
              )}
            >
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">
                  {i + 1}. {label}
                </span>
                <span className="flex items-center gap-3 tabular-nums">
                  {/* Drop from the previous step, inside the card so the list doesn't look crowded */}
                  {i > 0 && drop > 0 ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs",
                        isWorst
                          ? "bg-destructive/15 font-medium text-destructive"
                          : "bg-muted text-muted-foreground"
                      )}
                      title={`${formatNumber(drop)} cuentas se pierden en este paso`}
                    >
                      <ArrowDown className="size-3" />−{formatNumber(drop)} · {formatPct(lostPct)}
                      {isWorst ? " · mayor caída" : null}
                    </span>
                  ) : null}
                  <span>
                    <span className="font-semibold">{formatNumber(step.count)}</span>{" "}
                    <span className="text-muted-foreground">{formatPct(step.pct_of_signups)}</span>
                  </span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm bg-muted">
                <div
                  className={cn("h-full rounded-sm", isWorst ? "bg-destructive/80" : "bg-[var(--chart-1)]")}
                  style={{ width: `${Math.min(width, 100)}%` }}
                />
              </div>
              {step.any !== step.count ? (
                <span className="text-xs text-muted-foreground">
                  {formatNumber(step.any)} cumplen este paso sin haber completado los anteriores
                </span>
              ) : null}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
