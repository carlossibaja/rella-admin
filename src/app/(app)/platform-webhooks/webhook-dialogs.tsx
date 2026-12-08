"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { useSWRConfig } from "swr"

import { Checkbox, Switch } from "@/components/platform-webhooks/controls"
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
import { errorMessage, fieldErrors } from "@/lib/api/client"
import {
  PLATFORM_WEBHOOKS_KEY,
  PLATFORM_WEBHOOK_EVENTS,
  WEBHOOK_API_KEY_MAX,
  WEBHOOK_NAME_MAX,
  WEBHOOK_URL_MAX,
  createPlatformWebhook,
  deletePlatformWebhook,
  updatePlatformWebhook,
  type PlatformWebhook,
  type PlatformWebhookPayload,
} from "@/lib/api/platform-webhooks"

/** Create (webhook null) or edit dialog; the form remounts on every open so it starts fresh. */
export function WebhookFormDialog({
  open,
  onOpenChange,
  webhook,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  webhook: PlatformWebhook | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <WebhookForm webhook={webhook} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

/** Validation errors for `events.0`, `events.1`… are shown under the events group. */
function eventsError(errors: Record<string, string>) {
  return errors.events ?? Object.entries(errors).find(([field]) => field.startsWith("events."))?.[1]
}

function WebhookForm({ webhook, onDone }: { webhook: PlatformWebhook | null; onDone: () => void }) {
  const { mutate } = useSWRConfig()
  const [name, setName] = useState(webhook?.name ?? "")
  const [url, setUrl] = useState(webhook?.url ?? "")
  const [apiKey, setApiKey] = useState("")
  const [removeApiKey, setRemoveApiKey] = useState(false)
  const [events, setEvents] = useState<string[]>(webhook?.events ?? ["user.registered"])
  const [enabled, setEnabled] = useState(webhook?.enabled ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const valid = name.trim() !== "" && url.trim() !== "" && events.length > 0
  const keptKey = webhook?.has_api_key && !removeApiKey

  function toggleEvent(event: string, checked: boolean) {
    setEvents((current) =>
      checked ? [...current.filter((item) => item !== event), event] : current.filter((item) => item !== event)
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid) return
    setSaving(true)
    setErrors({})
    const payload: PlatformWebhookPayload = { name: name.trim(), url: url.trim(), events, enabled }
    if (removeApiKey) payload.remove_api_key = true
    else if (apiKey.trim() !== "") payload.api_key = apiKey.trim()
    try {
      const saved = webhook
        ? await updatePlatformWebhook(webhook.id, payload)
        : await createPlatformWebhook(payload)
      void mutate(PLATFORM_WEBHOOKS_KEY)
      toast.success(webhook ? "Webhook actualizado" : "Webhook creado", { description: saved.name })
      onDone()
    } catch (error) {
      const fields = fieldErrors(error)
      setErrors(fields)
      if (!Object.keys(fields).length) toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const apiKeyPlaceholder = keptKey
    ? `${webhook?.api_key_last4 ? `•••• ${webhook.api_key_last4}` : "••••"} — déjalo vacío para mantenerla`
    : "Opcional; se envía en el encabezado x-api-key"
  const eventsMessage = eventsError(errors)

  return (
    <form onSubmit={submit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{webhook ? "Editar webhook" : "Nuevo webhook"}</DialogTitle>
        <DialogDescription>
          Enviamos un POST con los datos del registro a esta URL cada vez que ocurre un evento.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-2">
        <Label htmlFor="webhook-name">Nombre</Label>
        <Input
          id="webhook-name"
          placeholder="Ej.: Bot de ventas Rella"
          value={name}
          maxLength={WEBHOOK_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name ? <p className="text-sm text-destructive">{errors.name}</p> : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="webhook-url">URL</Label>
        <Input
          id="webhook-url"
          type="url"
          inputMode="url"
          placeholder="https://..."
          value={url}
          maxLength={WEBHOOK_URL_MAX}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={Boolean(errors.url)}
        />
        {errors.url ? <p className="text-sm text-destructive">{errors.url}</p> : null}
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="webhook-api-key">API key</Label>
          {webhook?.has_api_key ? (
            <Button
              type="button"
              variant="link"
              size="xs"
              className={removeApiKey ? undefined : "text-destructive"}
              onClick={() => {
                setRemoveApiKey((current) => !current)
                setApiKey("")
              }}
            >
              {removeApiKey ? "Mantener clave" : "Quitar clave"}
            </Button>
          ) : null}
        </div>
        <Input
          id="webhook-api-key"
          type="password"
          autoComplete="new-password"
          placeholder={removeApiKey ? "La clave se quitará al guardar" : apiKeyPlaceholder}
          value={apiKey}
          maxLength={WEBHOOK_API_KEY_MAX}
          disabled={removeApiKey}
          onChange={(e) => setApiKey(e.target.value)}
          aria-invalid={Boolean(errors.api_key)}
        />
        {errors.api_key ? (
          <p className="text-sm text-destructive">{errors.api_key}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Se envía en el encabezado <code className="font-mono">x-api-key</code>. No se vuelve a mostrar.
          </p>
        )}
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Eventos</legend>
        {PLATFORM_WEBHOOK_EVENTS.map((item) => {
          const id = `webhook-event-${item.value}`
          return (
            <div key={item.value} className="flex items-center gap-2">
              <Checkbox
                id={id}
                checked={events.includes(item.value)}
                onCheckedChange={(checked) => toggleEvent(item.value, checked === true)}
                aria-invalid={Boolean(eventsMessage)}
              />
              <Label htmlFor={id} className="font-normal">
                {item.label}
                <code className="font-mono text-xs text-muted-foreground">{item.value}</code>
              </Label>
            </div>
          )
        })}
        {eventsMessage ? <p className="text-sm text-destructive">{eventsMessage}</p> : null}
      </fieldset>

      <div className="flex items-center justify-between gap-4 rounded-md border px-3 py-2">
        <div className="space-y-0.5">
          <Label htmlFor="webhook-enabled">Activo</Label>
          <p className="text-xs text-muted-foreground">Si está apagado no se envían eventos.</p>
        </div>
        <Switch id="webhook-enabled" checked={enabled} onCheckedChange={setEnabled} />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || saving}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          {webhook ? "Guardar cambios" : "Crear webhook"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function DeleteWebhookDialog({
  webhook,
  onOpenChange,
}: {
  webhook: PlatformWebhook | null
  onOpenChange: (open: boolean) => void
}) {
  const { mutate } = useSWRConfig()
  const [deleting, setDeleting] = useState(false)

  async function confirm() {
    if (!webhook) return
    setDeleting(true)
    try {
      await deletePlatformWebhook(webhook.id)
      void mutate(PLATFORM_WEBHOOKS_KEY)
      toast.success("Webhook eliminado", { description: webhook.name })
      onOpenChange(false)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={webhook !== null} onOpenChange={(next) => !deleting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Eliminar webhook</DialogTitle>
          <DialogDescription>
            Se eliminará «{webhook?.name}». Los nuevos registros dejarán de enviarse a esa URL.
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
