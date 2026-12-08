"use client"

import { useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"
import { Loader2, Pencil, Plus, Send, Trash2, Webhook } from "lucide-react"
import { toast } from "sonner"
import useSWR from "swr"

import { EmptyState, ErrorState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Switch } from "@/components/platform-webhooks/controls"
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { errorMessage } from "@/lib/api/client"
import {
  PLATFORM_WEBHOOKS_KEY,
  platformWebhookEventLabel,
  testPlatformWebhook,
  updatePlatformWebhook,
  type PlatformWebhook,
} from "@/lib/api/platform-webhooks"
import { formatDateTime, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

import { DeleteWebhookDialog, WebhookFormDialog } from "./webhook-dialogs"

const COLUMNS = 6

export default function PlatformWebhooksPage() {
  const { data, error, isLoading, mutate } = useSWR<PlatformWebhook[]>(PLATFORM_WEBHOOKS_KEY)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<PlatformWebhook | null>(null)
  const [deleting, setDeleting] = useState<PlatformWebhook | null>(null)
  const [toggling, setToggling] = useState<number | null>(null)
  const [testing, setTesting] = useState<number | null>(null)

  const webhooks = data ?? []

  function openForm(webhook: PlatformWebhook | null) {
    setEditing(webhook)
    setFormOpen(true)
  }

  async function toggleEnabled(webhook: PlatformWebhook, enabled: boolean) {
    setToggling(webhook.id)
    try {
      await updatePlatformWebhook(webhook.id, {
        name: webhook.name,
        url: webhook.url,
        events: webhook.events,
        enabled,
      })
      await mutate()
      toast.success(enabled ? "Webhook activado" : "Webhook desactivado", { description: webhook.name })
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setToggling(null)
    }
  }

  async function sendTest(webhook: PlatformWebhook) {
    setTesting(webhook.id)
    try {
      const result = await testPlatformWebhook(webhook.id)
      if (result.ok) {
        toast.success("Prueba enviada", {
          description: `${webhook.name} respondió ${result.status ?? "sin estado"}`,
        })
      } else {
        toast.error("La prueba falló", {
          description: [result.status ? `HTTP ${result.status}` : null, result.error]
            .filter(Boolean)
            .join(" · ") || "Sin respuesta del servidor.",
        })
      }
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setTesting(null)
      void mutate()
    }
  }

  return (
    <>
      <PageHeader
        title="Webhooks"
        description={
          data
            ? `${formatNumber(webhooks.length)} ${webhooks.length === 1 ? "webhook" : "webhooks"} · Envía los nuevos registros a una URL externa (p. ej. un bot de Rella) para activar el embudo de ventas`
            : "Envía los nuevos registros a una URL externa (p. ej. un bot de Rella) para activar el embudo de ventas"
        }
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Nuevo webhook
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
                <TableHead className="pl-4">Nombre</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Eventos</TableHead>
                <TableHead>Activo</TableHead>
                <TableHead>Última entrega</TableHead>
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
                : webhooks.map((webhook) => (
                    <TableRow key={webhook.id}>
                      <TableCell className="pl-4 font-medium">{webhook.name}</TableCell>
                      <TableCell>
                        <p className="max-w-xs truncate font-mono text-xs" title={webhook.url}>
                          {webhook.url}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {webhook.events.map((event) => (
                            <Badge key={event} variant="secondary" title={event}>
                              {platformWebhookEventLabel(event)}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={webhook.enabled}
                          disabled={toggling === webhook.id}
                          onCheckedChange={(checked) => void toggleEnabled(webhook, checked)}
                          aria-label={`${webhook.enabled ? "Desactivar" : "Activar"} ${webhook.name}`}
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <LastDelivery webhook={webhook} />
                      </TableCell>
                      <TableCell className="pr-4 text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openForm(webhook)}
                          aria-label={`Editar ${webhook.name}`}
                        >
                          <Pencil /> Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={testing === webhook.id}
                          onClick={() => void sendTest(webhook)}
                          aria-label={`Enviar prueba a ${webhook.name}`}
                        >
                          {testing === webhook.id ? <Loader2 className="animate-spin" /> : <Send />}
                          Enviar prueba
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(webhook)}
                          aria-label={`Eliminar ${webhook.name}`}
                        >
                          <Trash2 /> Eliminar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
          {!isLoading && data && webhooks.length === 0 ? (
            <EmptyState
              icon={Webhook}
              title="Aún no hay webhooks"
              description="Agrega una URL para recibir cada nuevo registro y activar el embudo de ventas."
              action={
                <Button variant="outline" onClick={() => openForm(null)}>
                  <Plus /> Nuevo webhook
                </Button>
              }
            />
          ) : null}
        </Card>
      )}

      <WebhookFormDialog
        key={editing?.id ?? "new"}
        open={formOpen}
        onOpenChange={setFormOpen}
        webhook={editing}
      />
      <DeleteWebhookDialog webhook={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </>
  )
}

/** Status of the last delivery; a failed one shows its error on hover. */
function LastDelivery({ webhook }: { webhook: PlatformWebhook }) {
  if (!webhook.last_delivered_at && webhook.last_status === null && !webhook.last_error) {
    return <span className="text-sm text-muted-foreground">Sin entregas</span>
  }

  const failed =
    Boolean(webhook.last_error) || webhook.last_status === null || webhook.last_status >= 400
  const label = webhook.last_status !== null ? `HTTP ${webhook.last_status}` : "Error"
  const when = webhook.last_delivered_at
    ? formatDistanceToNow(new Date(webhook.last_delivered_at), { addSuffix: true, locale: es })
    : null

  const badge = (
    <Badge
      className={cn(
        "border-transparent font-medium",
        failed
          ? "bg-red-500/12 text-red-700 dark:text-red-400"
          : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
      )}
    >
      {label}
    </Badge>
  )

  return (
    <div className="flex items-center gap-2">
      {failed && webhook.last_error ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="cursor-help" aria-label={`Error: ${webhook.last_error}`}>
              {badge}
            </button>
          </TooltipTrigger>
          <TooltipContent className="break-words">{webhook.last_error}</TooltipContent>
        </Tooltip>
      ) : (
        badge
      )}
      {when ? (
        <span className="text-xs text-muted-foreground" title={formatDateTime(webhook.last_delivered_at)}>
          {when}
        </span>
      ) : null}
    </div>
  )
}
