import { api } from "./client"

export const WEBHOOK_NAME_MAX = 100
export const WEBHOOK_URL_MAX = 2048
export const WEBHOOK_API_KEY_MAX = 500

/** Signup events the API can send; labels shown in the staff panel. */
export const PLATFORM_WEBHOOK_EVENTS = [
  { value: "user.registered", label: "Usuario registrado" },
  { value: "onboarding.completed", label: "Onboarding completado" },
] as const

export type PlatformWebhookEvent = (typeof PLATFORM_WEBHOOK_EVENTS)[number]["value"]

/** The API key never leaves the API: only whether one is set and its last 4 characters. */
export type PlatformWebhook = {
  id: number
  name: string
  url: string
  /** Known values in `PlatformWebhookEvent`; unknown ones are shown as plain text. */
  events: string[]
  enabled: boolean
  has_api_key: boolean
  /** null when there is no key or it is shorter than 8 characters. */
  api_key_last4: string | null
  last_delivered_at: string | null
  last_status: number | null
  last_error: string | null
  created_at: string
  updated_at: string
}

/** Empty/absent `api_key` keeps the current one on update; `remove_api_key` clears it. */
export type PlatformWebhookPayload = {
  name: string
  url: string
  api_key?: string
  remove_api_key?: boolean
  events: string[]
  enabled: boolean
}

export type PlatformWebhookTestResult = {
  ok: boolean
  status: number | null
  error: string | null
}

export const PLATFORM_WEBHOOKS_KEY = "/staff/platform-webhooks"

export function platformWebhookEventLabel(event: string) {
  return PLATFORM_WEBHOOK_EVENTS.find((item) => item.value === event)?.label ?? event
}

export async function createPlatformWebhook(
  payload: PlatformWebhookPayload
): Promise<PlatformWebhook> {
  const { data } = await api.post<{ data: PlatformWebhook }>(PLATFORM_WEBHOOKS_KEY, payload)
  return data.data
}

export async function updatePlatformWebhook(
  id: number,
  payload: PlatformWebhookPayload
): Promise<PlatformWebhook> {
  const { data } = await api.put<{ data: PlatformWebhook }>(`${PLATFORM_WEBHOOKS_KEY}/${id}`, payload)
  return data.data
}

export async function deletePlatformWebhook(id: number): Promise<void> {
  await api.delete(`${PLATFORM_WEBHOOKS_KEY}/${id}`)
}

/**
 * Sends a sample `user.registered` event to the endpoint (not wrapped in `data`). The API records the
 * delivery on the webhook and throttles this to 30 per minute.
 */
export async function testPlatformWebhook(id: number): Promise<PlatformWebhookTestResult> {
  const { data } = await api.post<PlatformWebhookTestResult>(`${PLATFORM_WEBHOOKS_KEY}/${id}/test`)
  return data
}
