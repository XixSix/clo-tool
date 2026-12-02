import { describe, expect, it } from 'vitest'
import Decimal from 'decimal.js'
import { cellWeight } from '@core/calculator/cell'

describe('cellWeight — trọng số ô trên toàn học phần', () => {
  it('đợt 15% chia 40% cho CLO → 6', () => {
    expect(cellWeight(15, 40).toNumber()).toBe(6)
  })

  it('đợt 50% chia 20% cho CLO → 10', () => {
    expect(cellWeight(50, 20).toNumber()).toBe(10)
  })

  it('CLO chiếm toàn bộ đợt → trọng số bằng trọng số đợt', () => {
    expect(cellWeight(20, 100).toNumber()).toBe(20)
  })

  it('tyLePhanBo = 0 → trọng số 0', () => {
    expect(cellWeight(50, 0).toNumber()).toBe(0)
  })

  it('tỷ lệ lẻ vẫn tính đúng bằng Decimal', () => {
    expect(cellWeight(15, 100 / 3).toNumber()).toBeCloseTo(5, 10)
  })

  it('trả về Decimal để cộng dồn chính xác', () => {
    expect(cellWeight(15, 40)).toBeInstanceOf(Decimal)
  })
})
