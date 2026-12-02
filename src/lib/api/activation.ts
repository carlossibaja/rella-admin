import { withQuery } from "./client"
import type { GroupBy } from "./metrics"

export type ActivationStepKey =
  | "registered"
  | "email_verified"
  | "organization_created"
  | "whatsapp_connected"
  | "ai_agent_created"
  | "ai_first_reply"
  | "paid"

export type ActivationStepCount = {
  key: ActivationStepKey
  /** Signups that reached this step and every earlier one. */
  count: number
  /** Signups that meet this step's rule, whatever the earlier steps. */
  any: number
  /** null when the cohort has no signups. */
  pct_of_signups: number | null
  /** null for the first step or when the previous step is 0. */
  pct_of_previous: number | null
}

export type ActivationSummary = { signups: number; steps: ActivationStepCount[] }

export type ActivationFilters = {
  from?: string
  to?: string
  group_by?: GroupBy
  /** A signup source, `direct`, or `unknown` (no attribution). */
  source?: string
}

export type Activation = {
  from: string
  to: string
  timezone: string
  group_by: GroupBy
  source: string | null
  steps: { key: ActivationStepKey; label: string }[]
  cohorts: ({ period: string } & ActivationSummary)[]
  totals: ActivationSummary
  /** Signups of the range per source, ignoring the source filter. */
  sources: { source: string; count: number }[]
  excluded: { deleted_organization: number }
}

export type StuckAccount = {
  user_id: number
  name: string
  email: string
  phone: string | null
  whatsapp_url: string | null
  organization_id: number | null
  organization_name: string | null
  /** Onboarding wizard answers of the company (keys below); null for companies created before it. */
  onboarding_purpose: string | null
  onboarding_channels: string[] | null
  onboarding_team_size: string | null
  /** Website URL or social @handle. */
  website: string | null
  signed_up_at: string
  last_activity_at: string | null
  source: string
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  referrer: string | null
  landing_path: string | null
}

export type StuckAccounts = {
  data: StuckAccount[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
    from: number | null
    to: number | null
  }
  filters: {
    from: string
    to: string
    step: ActivationStepKey
    source: string | null
    purpose: string | null
    team_size: string | null
  }
}

/** "¿Qué te trae a Rellachat?" answers (API OnboardingAnswers::PURPOSES). */
export const PURPOSE_LABELS: Record<string, string> = {
  business: "Herramienta para su negocio",
  team: "Herramienta para su equipo",
  evaluating: "Evaluando para recomendar",
  agency: "Agencia (ayuda a un cliente)",
  personal: "Uso personal o aprendizaje",
}

/** "¿Por qué canales?" answers. */
export const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  messenger: "Messenger",
  calls: "Llamadas",
  email: "Correo",
  other: "Otro",
}

/** "¿Cuántas personas atienden?" answers. */
export const TEAM_SIZE_LABELS: Record<string, string> = {
  "1": "Solo yo",
  "2_3": "2–3",
  "4_10": "4–10",
  "11_25": "11–25",
  "26_plus": "26+",
}

export function activationKey(filters: ActivationFilters) {
  return withQuery("/staff/activation", filters)
}

export function stuckAccountsKey(
  filters: ActivationFilters & {
    step: ActivationStepKey
    page?: number
    per_page?: number
    purpose?: string
    team_size?: string
  }
) {
  // Grouping does not apply to the list
  return withQuery("/staff/activation/stuck", {
    from: filters.from,
    to: filters.to,
    source: filters.source,
    step: filters.step,
    purpose: filters.purpose,
    team_size: filters.team_size,
    page: filters.page,
    per_page: filters.per_page,
  })
}

export const SOURCE_LABELS: Record<string, string> = {
  unknown: "Desconocido",
  direct: "Directo",
}

export function sourceLabel(source: string | null | undefined) {
  if (!source) return "—"
  return SOURCE_LABELS[source] ?? source
}
