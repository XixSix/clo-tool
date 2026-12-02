import { describe, expect, it } from 'vitest'
import { cloScoreFromAssessments, phaseCloScoreFromAssessments } from '@core/calculator/clo'
import type { AssessmentCLOScore, AssessmentResult } from '@core/types'
import { buildMockCourse } from '../../../fixtures/mockClass'

const course = buildMockCourse()

const GKT = { CLO2: (6 / 15) * 100, CLO3: (5 / 15) * 100, CLO4: (4 / 15) * 100 }
const GTX = { CLO2: (4 / 15) * 100, CLO3: (5 / 15) * 100, CLO4: (6 / 15) * 100 }

const cell = (cloId: string, diem: number, tyLePhanBo: number): AssessmentCLOScore => ({
  cloId,
  diem,
  tyLePhanBo
})

/** Điểm ô của một SV đã chốt sẵn (không đi qua cellScoreCalculator). */
const results = (): AssessmentResult[] => [
  { dotDanhGiaId: 'CC', nhom: 'CC', diem: 9.2, clo: [cell('CLO1', 9.2, 100)] },
  {
    dotDanhGiaId: 'GKT',
    nhom: 'GK',
    diem: 6.8,
    clo: [cell('CLO2', 7.5, GKT.CLO2), cell('CLO3', 7.5, GKT.CLO3), cell('CLO4', 5.0, GKT.CLO4)]
  },
  {
    dotDanhGiaId: 'GTX',
    nhom: 'GK',
    diem: 7.6,
    clo: [cell('CLO2', 6.7, GTX.CLO2), cell('CLO3', 8.0, GTX.CLO3), cell('CLO4', 7.8, GTX.CLO4)]
  },
  {
    dotDanhGiaId: 'CK',
    nhom: 'CK',
    diem: 7.4,
    clo: [
      cell('CLO2', 8.0, 20),
      cell('CLO3', 6.3, 20),
      cell('CLO4', 7.1, 40),
      cell('CLO5', 8.6, 20)
    ]
  }
]

describe('cloScoreFromAssessments', () => {
  it('trả đủ CLO theo cấu hình, đúng thứ tự', () => {
    expect(cloScoreFromAssessments(course, results())).toEqual([
      { cloId: 'CLO1', diem: 9.2 },
      { cloId: 'CLO2', diem: 7.6 },
      { cloId: 'CLO3', diem: 7.0 },
      { cloId: 'CLO4', diem: 7.0 },
      { cloId: 'CLO5', diem: 8.6 }
    ])
  })

  it('CLO không gom được mẫu nào → 0 (Quyết định #9)', () => {
    const onlyCc = results().filter((r) => r.dotDanhGiaId === 'CC')
    expect(cloScoreFromAssessments(course, onlyCc)).toEqual([
      { cloId: 'CLO1', diem: 9.2 },
      { cloId: 'CLO2', diem: 0 },
      { cloId: 'CLO3', diem: 0 },
      { cloId: 'CLO4', diem: 0 },
      { cloId: 'CLO5', diem: 0 }
    ])
  })
})

describe('phaseCloScoreFromAssessments', () => {
  it('process = CC + GK', () => {
    // CLO2 = (7,5·6 + 6,7·4)/10 = 7,18 → 7,2; CLO3 = (7,5·5 + 8·5)/10 = 7,75 → 7,8
    expect(phaseCloScoreFromAssessments(course, results(), 'process')).toEqual({
      CLO1: 9.2,
      CLO2: 7.2,
      CLO3: 7.8,
      CLO4: 6.7
    })
  })

  it('final = CK, CLO không được đo ở CK thì không có khóa', () => {
    expect(phaseCloScoreFromAssessments(course, results(), 'final')).toEqual({
      CLO2: 8,
      CLO3: 6.3,
      CLO4: 7.1,
      CLO5: 8.6
    })
  })
})
