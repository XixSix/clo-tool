import Decimal from 'decimal.js'
import type { BusinessRules } from '../types'

// decimal.js toàn cục: ROUND_HALF_UP, precision 20.
Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP
})

/** Làm tròn nửa lên (ROUND_HALF_UP), vd 6.25 → 6.3. */
export const roundHalfUp = (val: number | string | Decimal, decimals = 1): number => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return 0
  }
  const d = new Decimal(val)
  return d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber()
}

/** `chain`: làm tròn từng bước; `final_only`: giữ số gốc, không làm tròn bước trung gian. */
export const roundStep = (
  val: number,
  mode: BusinessRules['cheDoLamTron'],
  decimals = 1
): number => {
  if (mode === 'chain') {
    return roundHalfUp(val, decimals)
  }
  return val
}
