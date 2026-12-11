import { api } from "./client"

export const COUPON_CODE_MAX = 50
export const COUPON_PERCENT_MIN = 1
export const COUPON_PERCENT_MAX = 100
export const COUPON_MONTHS_MIN = 1
export const COUPON_MONTHS_MAX = 36

export type Coupon = {
  id: number
  /** Stored uppercase by the API. */
  code: string
  name: string | null
  description: string | null
  percent_off: number
  duration_months: number
  /** null = unlimited. */
  max_redemptions: number | null
  redemptions_count: number
  /** null = unlimited. */
  remaining_redemptions: number | null
  active_redemptions_count: number
  /** Monthly plans the coupon applies to; null = every monthly plan. */
  plan_ids: number[] | null
  starts_at: string | null
  expires_at: string | null
  is_active: boolean
  created_by: { id: number; name: string } | null
  created_at: string
  updated_at: string
}

/** `months_used` 0 means the redemption is reserved but its first payment has not gone through yet. */
export type CouponRedemption = {
  id: number
  organization: { id: number; name: string }
  months_used: number
  months_total: number
  created_at: string
  updated_at: string
}

export type CouponDetail = Coupon & { redemptions: CouponRedemption[] }

/**
 * Create needs code, percent_off and duration_months; update accepts any subset. Once the coupon has
 * redemptions the API rejects changes to code, percent_off and duration_months (422).
 */
export type CouponPayload = {
  code?: string
  name?: string | null
  description?: string | null
  percent_off?: number
  duration_months?: number
  max_redemptions?: number | null
  plan_ids?: number[] | null
  starts_at?: string | null
  expires_at?: string | null
  is_active?: boolean
}

export type CouponStatus = "active" | "inactive" | "expired" | "exhausted"

export const COUPONS_KEY = "/staff/coupons"

export function couponKey(id: number) {
  return `${COUPONS_KEY}/${id}`
}

/** Inactive wins over expired, which wins over exhausted. */
export function couponStatus(coupon: Coupon, now = Date.now()): CouponStatus {
  if (!coupon.is_active) return "inactive"
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= now) return "expired"
  if (coupon.remaining_redemptions === 0) return "exhausted"
  return "active"
}

export async function createCoupon(payload: CouponPayload): Promise<Coupon> {
  const { data } = await api.post<{ data: Coupon }>(COUPONS_KEY, payload)
  return data.data
}

export async function updateCoupon(id: number, payload: CouponPayload): Promise<Coupon> {
  const { data } = await api.put<{ data: Coupon }>(couponKey(id), payload)
  return data.data
}

/** The API answers 422 with a message when the coupon was already redeemed. */
export async function deleteCoupon(id: number): Promise<void> {
  await api.delete(couponKey(id))
}
