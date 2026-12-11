"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import useSWR, { useSWRConfig } from "swr"

import { Switch } from "@/components/platform-webhooks/controls"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage, fieldErrors } from "@/lib/api/client"
import {
  COUPONS_KEY,
  COUPON_CODE_MAX,
  COUPON_MONTHS_MAX,
  COUPON_MONTHS_MIN,
  COUPON_PERCENT_MAX,
  COUPON_PERCENT_MIN,
  couponKey,
  createCoupon,
  deleteCoupon,
  updateCoupon,
  type Coupon,
  type CouponDetail,
  type CouponPayload,
} from "@/lib/api/coupons"
import { TIMEZONE, formatDate, formatNumber } from "@/lib/format"

/** "50% × 3 meses". */
export function discountLabel(coupon: Pick<Coupon, "percent_off" | "duration_months">) {
  const months = coupon.duration_months
  return `${coupon.percent_off}% × ${months} ${months === 1 ? "mes" : "meses"}`
}

/** Bogota offset; Colombia has no DST. */
const BOGOTA_OFFSET = "-05:00"

/** ISO timestamp → `Y-m-d` in Bogota, for `<input type="date">`. */
function toDateInput(iso: string | null) {
  if (!iso) return ""
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date(iso))
}

/** Start of the Bogota day for `starts_at`, end of it for `expires_at`; empty clears the date. */
function fromDateInput(day: string, edge: "start" | "end") {
  if (!day) return null
  return `${day}T${edge === "start" ? "00:00:00" : "23:59:59"}${BOGOTA_OFFSET}`
}

/** Create (coupon null) or edit dialog; the form remounts on every open so it starts fresh. */
export function CouponFormDialog({
  open,
  onOpenChange,
  coupon,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  coupon: Coupon | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <CouponForm coupon={coupon} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm text-destructive">{message}</p> : null
}

function CouponForm({ coupon, onDone }: { coupon: Coupon | null; onDone: () => void }) {
  const { mutate } = useSWRConfig()
  const [code, setCode] = useState(coupon?.code ?? "")
  const [name, setName] = useState(coupon?.name ?? "")
  const [description, setDescription] = useState(coupon?.description ?? "")
  const [percentOff, setPercentOff] = useState(coupon ? String(coupon.percent_off) : "")
  const [durationMonths, setDurationMonths] = useState(coupon ? String(coupon.duration_months) : "")
  const [maxRedemptions, setMaxRedemptions] = useState(
    coupon?.max_redemptions != null ? String(coupon.max_redemptions) : ""
  )
  const [startsAt, setStartsAt] = useState(toDateInput(coupon?.starts_at ?? null))
  const [expiresAt, setExpiresAt] = useState(toDateInput(coupon?.expires_at ?? null))
  const [isActive, setIsActive] = useState(coupon?.is_active ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  /** The API rejects changing these once someone redeemed the coupon. */
  const locked = (coupon?.redemptions_count ?? 0) > 0
  const valid = code.trim() !== "" && percentOff !== "" && durationMonths !== ""

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid) return
    setSaving(true)
    setErrors({})
    const payload: CouponPayload = {
      name: name.trim() || null,
      description: description.trim() || null,
      max_redemptions: maxRedemptions === "" ? null : Number(maxRedemptions),
      starts_at: fromDateInput(startsAt, "start"),
      expires_at: fromDateInput(expiresAt, "end"),
      is_active: isActive,
    }
    if (!locked) {
      payload.code = code.trim().toUpperCase()
      payload.percent_off = Number(percentOff)
      payload.duration_months = Number(durationMonths)
    }
    try {
      const saved = coupon ? await updateCoupon(coupon.id, payload) : await createCoupon(payload)
      void mutate(COUPONS_KEY)
      if (coupon) void mutate(couponKey(coupon.id))
      toast.success(coupon ? "Cupón actualizado" : "Cupón creado", { description: saved.code })
      onDone()
    } catch (error) {
      const fields = fieldErrors(error)
      setErrors(fields)
      if (!Object.keys(fields).length) toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{coupon ? "Editar cupón" : "Nuevo cupón"}</DialogTitle>
        <DialogDescription>
          Descuento sobre la suscripción mensual durante los meses indicados.
          {coupon ? null : " Aplica a todos los planes mensuales."}
        </DialogDescription>
      </DialogHeader>

      {locked ? (
        <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          Este cupón ya fue usado: el código, el descuento y la duración no se pueden cambiar.
        </p>
      ) : null}

      <div className="grid gap-2">
        <Label htmlFor="coupon-code">Código</Label>
        <Input
          id="coupon-code"
          placeholder="Ej.: FUNDADORES50"
          className="font-mono uppercase"
          value={code}
          maxLength={COUPON_CODE_MAX}
          pattern="[A-Za-z0-9_\-]+"
          title="Solo letras, números, guion y guion bajo"
          disabled={locked}
          onChange={(e) => setCode(e.target.value)}
          aria-invalid={Boolean(errors.code)}
        />
        <FieldError message={errors.code} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="coupon-name">Nombre</Label>
        <Input
          id="coupon-name"
          placeholder="Opcional; p. ej. Clientes fundadores"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(errors.name)}
        />
        <FieldError message={errors.name} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="coupon-description">Descripción</Label>
        <Textarea
          id="coupon-description"
          placeholder="Opcional; nota interna"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-invalid={Boolean(errors.description)}
        />
        <FieldError message={errors.description} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="coupon-percent">Descuento (%)</Label>
          <Input
            id="coupon-percent"
            type="number"
            inputMode="numeric"
            min={COUPON_PERCENT_MIN}
            max={COUPON_PERCENT_MAX}
            step={1}
            value={percentOff}
            disabled={locked}
            onChange={(e) => setPercentOff(e.target.value)}
            aria-invalid={Boolean(errors.percent_off)}
          />
          <FieldError message={errors.percent_off} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="coupon-months">Duración (meses)</Label>
          <Input
            id="coupon-months"
            type="number"
            inputMode="numeric"
            min={COUPON_MONTHS_MIN}
            max={COUPON_MONTHS_MAX}
            step={1}
            value={durationMonths}
            disabled={locked}
            onChange={(e) => setDurationMonths(e.target.value)}
            aria-invalid={Boolean(errors.duration_months)}
          />
          <FieldError message={errors.duration_months} />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="coupon-max">Usos máximos</Label>
        <Input
          id="coupon-max"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          placeholder="Vacío = ilimitado"
          value={maxRedemptions}
          onChange={(e) => setMaxRedemptions(e.target.value)}
          aria-invalid={Boolean(errors.max_redemptions)}
        />
        <FieldError message={errors.max_redemptions} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="coupon-starts">Válido desde</Label>
          <Input
            id="coupon-starts"
            type="date"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            aria-invalid={Boolean(errors.starts_at)}
          />
          <FieldError message={errors.starts_at} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="coupon-expires">Vence</Label>
          <Input
            id="coupon-expires"
            type="date"
            min={startsAt || undefined}
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            aria-invalid={Boolean(errors.expires_at)}
          />
          <FieldError message={errors.expires_at} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-md border px-3 py-2">
        <div className="space-y-0.5">
          <Label htmlFor="coupon-active">Activo</Label>
          <p className="text-xs text-muted-foreground">
            Si está apagado nadie puede canjearlo; los canjes existentes siguen aplicando.
          </p>
        </div>
        <Switch id="coupon-active" checked={isActive} onCheckedChange={setIsActive} />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || saving}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          {coupon ? "Guardar cambios" : "Crear cupón"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function DeleteCouponDialog({
  coupon,
  onOpenChange,
}: {
  coupon: Coupon | null
  onOpenChange: (open: boolean) => void
}) {
  const { mutate } = useSWRConfig()
  const [deleting, setDeleting] = useState(false)

  async function confirm() {
    if (!coupon) return
    setDeleting(true)
    try {
      await deleteCoupon(coupon.id)
      void mutate(COUPONS_KEY)
      toast.success("Cupón eliminado", { description: coupon.code })
      onOpenChange(false)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={coupon !== null} onOpenChange={(next) => !deleting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Eliminar cupón</DialogTitle>
          <DialogDescription>
            Se eliminará «{coupon?.code}». Si ya fue usado no se puede eliminar; desactívalo en su lugar.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={deleting} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" disabled={deleting} onClick={() => void confirm()}>
            {deleting ? <Loader2 className="animate-spin" /> : null}
            Eliminar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Coupon summary plus every organization that redeemed it. */
export function CouponDetailsDialog({
  coupon,
  onOpenChange,
}: {
  coupon: Coupon | null
  onOpenChange: (open: boolean) => void
}) {
  const { data, error, isLoading } = useSWR<CouponDetail>(coupon ? couponKey(coupon.id) : null)
  const redemptions = data?.redemptions ?? []

  return (
    <Dialog open={coupon !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-mono">{coupon?.code}</DialogTitle>
          <DialogDescription>
            {[coupon?.name, coupon ? discountLabel(coupon) : null].filter(Boolean).join(" · ")}
          </DialogDescription>
        </DialogHeader>

        {coupon?.description ? <p className="text-sm text-muted-foreground">{coupon.description}</p> : null}

        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Planes</dt>
            <dd>
              {coupon?.plan_ids?.length
                ? `${formatNumber(coupon.plan_ids.length)} ${coupon.plan_ids.length === 1 ? "plan" : "planes"}`
                : "Todos los mensuales"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Creado por</dt>
            <dd>{coupon?.created_by?.name ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Válido desde</dt>
            <dd>{formatDate(coupon?.starts_at)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Vence</dt>
            <dd>{formatDate(coupon?.expires_at)}</dd>
          </div>
        </dl>

        <div className="overflow-hidden rounded-md border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Empresa</TableHead>
                <TableHead>Meses usados</TableHead>
                <TableHead className="pr-4">Canjeado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && !data ? (
                Array.from({ length: 2 }, (_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 3 }, (_, j) => (
                      <TableCell key={j} className={j === 0 ? "pl-4" : undefined}>
                        <Skeleton className="h-5 w-full max-w-32" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : error && !data ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-6 text-center text-sm text-destructive">
                    {errorMessage(error)}
                  </TableCell>
                </TableRow>
              ) : redemptions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-6 text-center text-sm text-muted-foreground">
                    Aún nadie ha canjeado este cupón.
                  </TableCell>
                </TableRow>
              ) : (
                redemptions.map((redemption) => (
                  <TableRow key={redemption.id}>
                    <TableCell className="pl-4 font-medium">{redemption.organization.name}</TableCell>
                    <TableCell>
                      {redemption.months_used === 0 ? (
                        <Badge variant="secondary">Pendiente de pago</Badge>
                      ) : (
                        `${formatNumber(redemption.months_used)} / ${formatNumber(redemption.months_total)}`
                      )}
                    </TableCell>
                    <TableCell className="pr-4 whitespace-nowrap">{formatDate(redemption.created_at)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
