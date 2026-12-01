import Decimal from 'decimal.js'

/**
 * Trọng số của một ô (đợt, CLO) trong toàn học phần (đơn vị %).
 *
 * = trọng số đợt (%) × tỷ lệ phân bổ CLO trong đợt (%) / 100
 */
export const cellWeight = (dotWeightPercent: number, tyLePhanBo: number): Decimal =>
  new Decimal(dotWeightPercent).mul(tyLePhanBo).div(100)
