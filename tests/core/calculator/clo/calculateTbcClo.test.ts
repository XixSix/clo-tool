import { describe, expect, it } from 'vitest'
import { calculateTbcClo } from '@core/calculator/clo'
import type { CLOResult, Course } from '@core/types'
import { buildMockCourse } from '../../../fixtures/mockClass'

const course = buildMockCourse()

const cloResults: CLOResult[] = [
  { cloId: 'CLO1', diem: 9.2 },
  { cloId: 'CLO2', diem: 7.6 },
  { cloId: 'CLO3', diem: 7.0 },
  { cloId: 'CLO4', diem: 7.0 },
  { cloId: 'CLO5', diem: 8.6 }
]

describe('calculateTbcClo', () => {
  it('TBC = trung bình cộng các CLO của học phần', () => {
    // (9,2 + 7,6 + 7,0 + 7,0 + 8,6)/5 = 7,88 → 7,9
    expect(calculateTbcClo(course, cloResults)).toEqual({
      tbcClo: 7.9,
      tbcCloInWords: 'Bảy phẩy chín'
    })
  })

  it('chia theo cloList: CLO thiếu trong cloResults được tính 0', () => {
    const missingClo5 = cloResults.filter((c) => c.cloId !== 'CLO5')
    // (9,2 + 7,6 + 7,0 + 7,0 + 0)/5 = 6,16 → 6,2
    expect(calculateTbcClo(course, missingClo5).tbcClo).toBe(6.2)
  })

  it('học phần không có CLO → 0', () => {
    const emptyCourse: Course = { ...course, cloList: [] }
    expect(calculateTbcClo(emptyCourse, [])).toEqual({
      tbcClo: 0,
      tbcCloInWords: 'Không phẩy không'
    })
  })
})
