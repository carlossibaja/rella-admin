"use client"

import { useState } from "react"
import Link from "next/link"
import { Copy, MessageCircle, Users } from "lucide-react"
import { toast } from "sonner"
import useSWR from "swr"

import { EmptyState, ErrorState } from "@/components/empty-state"
import { SimplePagination } from "@/components/simple-pagination"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  sourceLabel,
  stuckAccountsKey,
  type ActivationFilters,
  type ActivationStepKey,
  type StuckAccount,
  type StuckAccounts as StuckAccountsPage,
} from "@/lib/api/activation"
import { errorMessage, fetchBody } from "@/lib/api/client"
import { formatDate, formatDateTime } from "@/lib/format"

const PER_PAGE = 25

function copyEmail(email: string) {
  void navigator.clipboard
    .writeText(email)
    .then(() => toast.success("Correo copiado."))
    .catch(() => toast.error("No se pudo copiar el correo."))
}

function SourceCell({ account }: { account: StuckAccount }) {
  const details = [
    account.utm_medium && `Medio: ${account.utm_medium}`,
    account.utm_campaign && `Campaña: ${account.utm_campaign}`,
    account.referrer && `Referido: ${account.referrer}`,
    account.landing_path && `Llegó a: ${account.landing_path}`,
  ].filter(Boolean) as string[]

  if (details.length === 0) return <span>{sourceLabel(account.source)}</span>

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help underline decoration-dotted underline-offset-4">
          {sourceLabel(account.source)}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        {details.map((line) => (
          <p key={line} className="break-all">
            {line}
          </p>
        ))}
      </TooltipContent>
    </Tooltip>
  )
}

/** Accounts whose furthest step is `step`, paginated. Remount (key) to reset the page on filter changes. */
export function StuckAccounts({
  step,
  stepLabel,
  nextStepLabel,
  filters,
}: {
  step: ActivationStepKey
  stepLabel: string
  nextStepLabel: string | null
  filters: ActivationFilters
}) {
  const [page, setPage] = useState(1)
  const { data, error, isLoading, mutate } = useSWR<StuckAccountsPage>(
    stuckAccountsKey({ ...filters, step, page, per_page: PER_PAGE }),
    fetchBody
  )
  const rows = data?.data ?? []
  const loading = isLoading && !data

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b py-4">
        <CardTitle>Cuentas en «{stepLabel}»</CardTitle>
        <CardDescription>
          {nextStepLabel
            ? `Llegaron hasta este paso y no han completado «${nextStepLabel}». Las más recientes primero.`
            : "Completaron todos los pasos. Las más recientes primero."}
        </CardDescription>
      </CardHeader>
      {error && !data ? (
        <CardContent className="p-4">
          <ErrorState message={errorMessage(error)} onRetry={() => void mutate()} />
        </CardContent>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Nombre</TableHead>
                <TableHead>Correo</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Registro</TableHead>
                <TableHead>Última actividad</TableHead>
                <TableHead className="pr-4">Origen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7} className="px-4">
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7}>
                    <EmptyState icon={Users} title="No hay cuentas en este paso" />
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((account) => (
                  <TableRow key={account.user_id}>
                    <TableCell className="pl-4 font-medium">{account.name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span className="truncate">{account.email}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 shrink-0"
                          aria-label={`Copiar ${account.email}`}
                          onClick={() => copyEmail(account.email)}
                        >
                          <Copy className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {account.whatsapp_url ? (
                        <a
                          href={account.whatsapp_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"
                        >
                          <MessageCircle className="size-3.5" />
                          {account.phone}
                        </a>
                      ) : (
                        account.phone ?? "—"
                      )}
                    </TableCell>
                    <TableCell>
                      {account.organization_id ? (
                        <Link
                          href={`/organizations/${account.organization_id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {account.organization_name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(account.signed_up_at)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(account.last_activity_at)}</TableCell>
                    <TableCell className="pr-4">
                      <SourceCell account={account} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {data && data.meta.total > 0 ? (
            <div className="border-t px-4 py-3">
              <SimplePagination
                page={data.meta.current_page}
                lastPage={data.meta.last_page}
                from={data.meta.from}
                to={data.meta.to}
                total={data.meta.total}
                onPageChange={setPage}
              />
            </div>
          ) : null}
        </>
      )}
    </Card>
  )
}
