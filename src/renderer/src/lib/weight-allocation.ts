import { WEIGHT_DECIMAL_PLACES } from '@core/rules'

/** Chia số thực thành số nguyên sao cho tổng đúng bằng `targetTotal` (largest remainder). */
function allocateIntegers(values: number[], targetTotal: number): number[] {
  if (values.length === 0) return []

  const target = Math.max(0, Math.round(targetTotal))
  const safe = values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0))
  const total = safe.reduce((sum, value) => sum + value, 0)

  if (total <= 0) {
    const base = Math.floor(target / safe.length)
    const result = safe.map(() => base)
    for (let index = 0; index < target - base * safe.length; index += 1) result[index] += 1
    return result
  }

  const raw = safe.map((value) => (value / total) * target)
  const result = raw.map((value) => Math.floor(value))
  let remainder = target - result.reduce((sum, value) => sum + value, 0)

  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index)

  for (let offset = 0; remainder > 0; offset += 1, remainder -= 1) {
    result[order[offset % order.length].index] += 1
  }

  return result
}

/** Phân bổ trọng số theo bước nhỏ nhất cho phép, giữ tổng trọng số của đợt. */
export function allocateWeights(values: number[], targetTotal: number): number[] {
  const scale = 10 ** WEIGHT_DECIMAL_PLACES
  return allocateIntegers(values, targetTotal * scale).map((units) => units / scale)
}
