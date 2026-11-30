import Decimal from 'decimal.js'
import { roundStep } from './rounding'
import type { BusinessRules } from '../types'

export interface WeightedSample {
  value: number
  weight: number | Decimal
}

export interface WeightedMeanResult {
  /** Trung bình đã làm tròn; 0 nếu tổng trọng số <= 0. */
  value: number
  /** Tổng trọng số thực tế, để caller quyết định có dùng `value` hay không. */
  totalWeight: Decimal
}

/** Σ(wᵢ·vᵢ)/Σwᵢ, chuẩn hoá theo tổng trọng số thực; 0 nếu Σw <= 0. */
export const weightedMeanOf = (
  samples: readonly WeightedSample[],
  mode: BusinessRules['cheDoLamTron'],
  decimals = 1
): WeightedMeanResult => {
  let sum = new Decimal(0)
  let totalWeight = new Decimal(0)

  for (const { value, weight } of samples) {
    const w = new Decimal(weight ?? 0)
    sum = sum.add(w.mul(value))
    totalWeight = totalWeight.add(w)
  }

  const value = totalWeight.lte(0) ? 0 : roundStep(sum.div(totalWeight).toNumber(), mode, decimals)
  return { value, totalWeight }
}
