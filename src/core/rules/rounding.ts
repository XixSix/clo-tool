/**
 * Số học làm tròn chuẩn QĐ450 bằng decimal.js.
 *
 * Gồm:
 * - roundHalfUp: làm tròn nửa lên (ROUND_HALF_UP)
 * - roundStep: làm tròn theo chế độ chain / final_only
 * - RoundingMode: lấy từ BusinessRules.cheDoLamTron
 *
 * Lưu ý: tầng này là số học thuần — không import Course, không đọc rule của môn.
 * Chế độ (mode) do nơi gọi truyền vào; default duy nhất nằm ở rules/defaults.ts.
 */

import Decimal from 'decimal.js'
import type { BusinessRules } from '../types'

// Cấu hình decimal.js toàn cục chế độ làm tròn nửa lên (ROUND_HALF_UP)
// và độ chính xác 20 chữ số cho các phép tính trung gian
Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP
})

/**
 * Làm tròn nửa lên (ROUND_HALF_UP) bằng decimal.js.
 * 
 * 6.25 -> 6.3, 8.75 -> 8.8, 7.75 -> 7.8, 5.75 -> 5.8
 */
export function roundHalfUp(val: number | string | Decimal, decimals = 1): number {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return 0
  }
  const d = new Decimal(val)
  return d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber()
}

/**
 * Hỗ trợ làm tròn theo chế độ:
 * - 'chain': làm tròn từng bước dùng cho cấp tiếp theo
 * - 'final_only': giữ số gốc, không làm tròn ở bước trung gian
 *
 * `mode` là bắt buộc
 */
export function roundStep(val: number, mode: BusinessRules['cheDoLamTron'], decimals = 1): number {
  if (mode === 'chain') {
    return roundHalfUp(val, decimals)
  }
  return val
}
