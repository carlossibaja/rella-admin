"use client"

import { useState } from "react"
import { Building2, MessageCircle, MousePointerClick, UserPlus } from "lucide-react"
import useSWR from "swr"

import { EmptyState, ErrorState } from "@/components/empty-state"
import { KpiCard } from "@/components/kpi-card"
import { PageHeader } from "@/components/page-header"
import { DateField, GroupBySelect } from "@/components/range-filters"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  activationKey,
  sourceLabel,
  type Activation,
  type ActivationStepKey,
} from "@/lib/api/activation"
import { errorMessage } from "@/lib/api/client"
import type { GroupBy } from "@/lib/api/metrics"
import { addMonths, currentMonth, formatNumber, formatPct, todayLocal } from "@/lib/format"

import { CohortTable } from "./cohort-table"
import { FunnelBars } from "./funnel-bars"
import { StuckAccounts } from "./stuck-accounts"

const ALL = "all"

export default function ActivationPage() {
  const [to, setTo] = useState(todayLocal)
  // This month and the two before, like the API default
  const [from, setFrom] = useState(() => `${addMonths(currentMonth(), -2)}-01`)
  const [groupBy, setGroupBy] = useState<GroupBy>("month")
  const [source, setSource] = useState("")
  const [step, setStep] = useState<ActivationStepKey | null>(null)

  const filters = { from, to, group_by: groupBy, source }
  const { data, error, isLoading, mutate } = useSWR<Activation>(activationKey(filters))
  const loading = isLoading && !data
  const steps = data?.steps ?? []
  const stepIndex = step ? steps.findIndex((s) => s.key === step) : -1
  const totals = data ? Object.fromEntries(data.totals.steps.map((s) => [s.key, s])) : {}

  function selectStep(next: ActivationStepKey) {
    setStep(next)
    requestAnimationFrame(() =>
      document.getElementById("stuck-accounts")?.scrollIntoView({ behavior: "smooth", block: "start" })
    )
  }

  // Keep the selected source in the list even when the new range has no signups from it
  const sources = data?.sources ?? []
  const sourceOptions = source && !sources.some((s) => s.source === source) ? [...sources, { source, count: 0 }] : sources

  return (
    <>
      <PageHeader
        title="Activación"
        description="Cuántas cuentas nuevas llegan a cada paso, por mes de registro, y quiénes se quedaron dónde."
      />

      <Card className="py-4">
        <CardContent className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4">
          <DateField id="from" label="Desde" value={from} max={to} onChange={setFrom} />
          <DateField id="to" label="Hasta" value={to} min={from} onChange={setTo} />
          <GroupBySelect value={groupBy} onChange={setGroupBy} />
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Origen</Label>
            <Select value={source || ALL} onValueChange={(value) => setSource(value === ALL ? "" : value)}>
              <SelectTrigger className="w-full" aria-label="Origen">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todos</SelectItem>
                {sourceOptions.map((option) => (
                  <SelectItem key={option.source} value={option.source}>
                    {sourceLabel(option.source)} ({formatNumber(option.count)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {error && !data ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void mutate()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Registros" icon={UserPlus} loading={loading} value={formatNumber(data?.totals.signups)} />
            <KpiCard
              label="Crearon la empresa"
              icon={Building2}
              loading={loading}
              value={formatPct(totals.organization_created?.pct_of_signups ?? null)}
              hint={`${formatNumber(totals.organization_created?.count)} cuentas`}
            />
            <KpiCard
              label="La IA ya respondió"
              icon={MessageCircle}
              loading={loading}
              value={formatPct(totals.ai_first_reply?.pct_of_signups ?? null)}
              hint={`${formatNumber(totals.ai_first_reply?.count)} cuentas`}
            />
            <KpiCard
              label="Pagaron un plan"
              icon={MousePointerClick}
              loading={loading}
              value={formatPct(totals.paid?.pct_of_signups ?? null)}
              hint={`${formatNumber(totals.paid?.count)} cuentas`}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Embudo</CardTitle>
              <CardDescription>
                Cada paso cuenta las cuentas que completaron ese paso y todos los anteriores. Haz clic en un paso
                para ver quiénes se quedaron ahí.
                {data && data.excluded.deleted_organization > 0
                  ? ` No incluye ${formatNumber(data.excluded.deleted_organization)} cuenta(s) cuya empresa fue eliminada.`
                  : null}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-96 w-full rounded-lg" />
              ) : !data || data.totals.signups === 0 ? (
                <EmptyState className="h-72" icon={UserPlus} title="Sin registros en este periodo" />
              ) : (
                <FunnelBars data={data} selected={step} onSelect={selectStep} />
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="border-b py-4">
              <CardTitle>Cohortes</CardTitle>
              <CardDescription>
                Porcentaje de los registros de cada periodo que llegó a cada paso. Haz clic en un paso para ver
                sus cuentas.
              </CardDescription>
            </CardHeader>
            <div className="overflow-x-auto">
              <CohortTable data={data} loading={loading} selected={step} onSelect={selectStep} />
            </div>
          </Card>

          <div id="stuck-accounts" className="scroll-mt-20">
            {step && stepIndex >= 0 ? (
              <StuckAccounts
                key={`${step}|${from}|${to}|${source}`}
                step={step}
                stepLabel={steps[stepIndex].label}
                nextStepLabel={steps[stepIndex + 1]?.label ?? null}
                filters={{ from, to, source }}
              />
            ) : data && data.totals.signups > 0 ? (
              <p className="text-center text-sm text-muted-foreground">
                Selecciona un paso del embudo para ver las cuentas que se quedaron en él.
              </p>
            ) : null}
          </div>
        </>
      )}
    </>
  )
}
