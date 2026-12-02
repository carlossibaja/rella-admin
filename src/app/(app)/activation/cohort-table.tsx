"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Activation, ActivationStepKey } from "@/lib/api/activation"
import { formatNumber, formatPct, formatPeriod } from "@/lib/format"
import { cn } from "@/lib/utils"

/** Rows = signup periods (newest first); columns = steps as % of the period's signups. */
export function CohortTable({
  data,
  loading,
  selected,
  onSelect,
}: {
  data: Activation | undefined
  loading: boolean
  selected: ActivationStepKey | null
  onSelect: (step: ActivationStepKey) => void
}) {
  const steps = data?.steps ?? []
  const cohorts = [...(data?.cohorts ?? [])].reverse()

  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/40 hover:bg-muted/40">
          <TableHead className="pl-4">Cohorte</TableHead>
          {steps.map((step) => (
            <TableHead key={step.key} className="text-right">
              <button
                type="button"
                onClick={() => onSelect(step.key)}
                className={cn(
                  "whitespace-normal text-right underline-offset-4 hover:underline",
                  selected === step.key && "text-primary"
                )}
              >
                {step.label}
              </button>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading
          ? Array.from({ length: 3 }, (_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={8} className="px-4">
                  <Skeleton className="h-5 w-full" />
                </TableCell>
              </TableRow>
            ))
          : cohorts.map((cohort) => (
              <TableRow key={cohort.period}>
                <TableCell className="pl-4 whitespace-nowrap">
                  {formatPeriod(cohort.period, data?.group_by ?? "month")}
                </TableCell>
                {cohort.steps.map((step, i) => (
                  <TableCell key={step.key} className="text-right tabular-nums">
                    {i === 0 ? (
                      <span className="font-medium">{formatNumber(step.count)}</span>
                    ) : (
                      <span className="inline-flex flex-col items-end leading-tight">
                        <span>{formatPct(step.pct_of_signups)}</span>
                        <span className="text-xs text-muted-foreground">{formatNumber(step.count)}</span>
                      </span>
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
      </TableBody>
    </Table>
  )
}
