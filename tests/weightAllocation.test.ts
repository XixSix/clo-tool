import { describe, expect, it } from 'vitest'
import { allocateWeights } from '../src/renderer/src/lib/weight-allocation'

describe('allocateWeights', () => {
  it('phân bổ từng 0,1% và giữ tổng 7,5%', () => {
    expect(allocateWeights([1, 1], 7.5)).toEqual([3.8, 3.7])
  })

  it('tổng đúng 100 cho trọng số lẻ', () => {
    expect(allocateWeights([33.33, 33.33, 33.34], 100)).toEqual([33.3, 33.3, 33.4])
  })

  it('trả mảng rỗng khi đầu vào rỗng', () => {
    expect(allocateWeights([], 100)).toEqual([])
  })

  it('target 0 → toàn bộ bằng 0', () => {
    expect(allocateWeights([10, 20, 30], 0)).toEqual([0, 0, 0])
  })

  it('phần tử 0 được giữ nguyên', () => {
    const result = allocateWeights([0, 50, 50], 100)
    expect(result).toEqual([0, 50, 50])
  })
})
