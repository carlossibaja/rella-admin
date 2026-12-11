"use client"

import { useState } from "react"
import { Eye, Loader2, Pencil, Plus, Power, PowerOff, TicketPercent, Trash2 } from "lucide-react"
import { toast } from "sonner"
import useSWR, { useSWRConfig } from "swr"

import { EmptyState, ErrorState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { errorMessage } from "@/lib/api/client"
import {
  COUPONS_KEY,
  couponKey,
  couponStatus,
  updateCoupon,
  type Coupon,
  type CouponStatus,
} from "@/lib/api/coupons"
import { formatDate, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

import { CouponDetailsDialog, CouponFormDialog, DeleteCouponDialog, discountLabel } from "./coupon-dialogs"

const COLUMNS = 8

const STATUS: Record<CouponStatus, { label: string; className: string }> = {
  active: { label: "Activo", className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" },
  inactive: { label: "Inactivo", className: "bg-muted text-muted-foreground" },
  expired: { label: "Vencido", className: "bg-amber-500/12 text-amber-700 dark:text-amber-400" },
  exhausted: { label: "Agotado", className: "bg-red-500/12 text-red-700 dark:text-red-400" },
}

export default function CouponsPage() {
  const { data, error, isLoading, mutate } = useSWR<Coupon[]>(COUPONS_KEY)
  const { mutate: globalMutate } = useSWRConfig()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Coupon | null>(null)
  const [deleting, setDeleting] = useState<Coupon | null>(null)
  const [viewing, setViewing] = useState<Coupon | null>(null)
  const [toggling, setToggling] = useState<number | null>(null)

  const coupons = data ?? []

  function openForm(coupon: Coupon | null) {
    setEditing(coupon)
    setFormOpen(true)
  }

  async function toggleActive(coupon: Coupon) {
    const isActive = !coupon.is_active
    setToggling(coupon.id)
    try {
      await updateCoupon(coupon.id, { is_active: isActive })
      await mutate()
      void globalMutate(couponKey(coupon.id))
      toast.success(isActive ? "Cupón activado" : "Cupón desactivado", { description: coupon.code })
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setToggling(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Cupones"
        description={
          data
            ? `${formatNumber(coupons.length)} ${coupons.length === 1 ? "cupón" : "cupones"} · Descuentos sobre la suscripción mensual durante varios meses`
            : "Descuentos sobre la suscripción mensual durante varios meses"
        }
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Nuevo cupón
          </Button>
        }
      />

      {error && !data ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void mutate()} />
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Código</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Descuento</TableHead>
                <TableHead>Usos</TableHead>
                <TableHead>En curso</TableHead>
                <TableHead>Vigencia</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="pr-4 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && !data
                ? Array.from({ length: 3 }, (_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: COLUMNS }, (_, j) => (
                        <TableCell key={j} className={j === 0 ? "pl-4" : undefined}>
                          <Skeleton className="h-5 w-full max-w-40" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : coupons.map((coupon) => {
                    const status = STATUS[couponStatus(coupon)]
                    return (
                      <TableRow key={coupon.id}>
                        <TableCell className="pl-4 font-mono font-medium">{coupon.code}</TableCell>
                        <TableCell>
                          <p className="max-w-48 truncate" title={coupon.name ?? undefined}>
                            {coupon.name ?? <span className="text-muted-foreground">—</span>}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{discountLabel(coupon)}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {formatNumber(coupon.redemptions_count)} /{" "}
                          {coupon.max_redemptions === null ? "∞" : formatNumber(coupon.max_redemptions)}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatNumber(coupon.active_redemptions_count)}
                        </TableCell>
                        <TableCell className="text-sm whitespace-nowrap">
                          <Validity coupon={coupon} />
                        </TableCell>
                        <TableCell>
                          <Badge className={cn("border-transparent font-medium", status.className)}>
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="pr-4 text-right whitespace-nowrap">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewing(coupon)}
                            aria-label={`Ver detalles de ${coupon.code}`}
                          >
                            <Eye /> Detalles
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openForm(coupon)}
                            aria-label={`Editar ${coupon.code}`}
                          >
                            <Pencil /> Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={toggling === coupon.id}
                            onClick={() => void toggleActive(coupon)}
                            aria-label={`${coupon.is_active ? "Desactivar" : "Activar"} ${coupon.code}`}
                          >
                            {toggling === coupon.id ? (
                              <Loader2 className="animate-spin" />
                            ) : coupon.is_active ? (
                              <PowerOff />
                            ) : (
                              <Power />
                            )}
                            {coupon.is_active ? "Desactivar" : "Activar"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleting(coupon)}
                            aria-label={`Eliminar ${coupon.code}`}
                          >
                            <Trash2 /> Eliminar
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
            </TableBody>
          </Table>
          {!isLoading && data && coupons.length === 0 ? (
            <EmptyState
              icon={TicketPercent}
              title="Aún no hay cupones"
              description="Crea un cupón para dar un descuento en los primeros meses de suscripción."
              action={
                <Button variant="outline" onClick={() => openForm(null)}>
                  <Plus /> Nuevo cupón
                </Button>
              }
            />
          ) : null}
        </Card>
      )}

      <CouponFormDialog
        key={editing?.id ?? "new"}
        open={formOpen}
        onOpenChange={setFormOpen}
        coupon={editing}
      />
      <CouponDetailsDialog coupon={viewing} onOpenChange={(open) => !open && setViewing(null)} />
      <DeleteCouponDialog coupon={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  )
}

/** "Desde … · Hasta …", or "Sin límite" when neither date is set. */
function Validity({ coupon }: { coupon: Coupon }) {
  if (!coupon.starts_at && !coupon.expires_at) {
    return <span className="text-muted-foreground">Sin límite</span>
  }
  return (
    <div className="grid leading-tight">
      {coupon.starts_at ? <span>Desde {formatDate(coupon.starts_at)}</span> : null}
      {coupon.expires_at ? <span>Hasta {formatDate(coupon.expires_at)}</span> : null}
    </div>
  )
}
