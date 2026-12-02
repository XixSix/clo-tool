import Decimal from 'decimal.js'

export interface WeightedSample {
  value: number
  weight: number | Decimal
}

export interface WeightedMeanResult {
  /** Trung bình CHƯA làm tròn; 0 nếu tổng trọng số <= 0. */
  rawScore: number
  /** Tổng trọng số thực tế, để caller quyết định có dùng `rawScore` hay không. */
  totalWeight: Decimal
}

/** Σ(wᵢ·vᵢ)/Σwᵢ, chuẩn hoá theo tổng trọng số thực, chưa làm tròn; 0 nếu Σw <= 0. */
export const weightedMeanOf = (samples: readonly WeightedSample[]): WeightedMeanResult => {
  let sum = new Decimal(0)
  let totalWeight = new Decimal(0)

  for (const { value, weight } of samples) {
    const w = new Decimal(weight)
    sum = sum.add(w.mul(value))
    totalWeight = totalWeight.add(w)
  }

  return {
    rawScore: totalWeight.lte(0) ? 0 : sum.div(totalWeight).toNumber(),
    totalWeight
  }
}
