import { describe, expect, it } from 'vitest'
import { weightedCloAcross } from '@core/calculator/clo/weightedCloAcross'
import type { AssessmentCLOScore, AssessmentGroup, AssessmentResult } from '@core/types'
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

describe('weightedCloAcross', () => {
  it('trộn các đợt đo cùng một CLO theo trọng số ô', () => {
    const scores = weightedCloAcross(course, results())
    // CLO2 = (7,5·6 + 6,7·4 + 8·10)/20 = 7,59 → 7,6
    expect(scores.CLO2).toBe(7.6)
    // CLO3 = (7,5·5 + 8·5 + 6,3·10)/20 = 7,025 → 7,0
    expect(scores.CLO3).toBe(7.0)
    // CLO4 = (5·4 + 7,8·6 + 7,1·20)/30 = 6,96 → 7,0
    expect(scores.CLO4).toBe(7.0)
  })

  it('CLO chỉ đo ở một đợt thì giữ nguyên điểm ô', () => {
    const scores = weightedCloAcross(course, results())
    expect(scores.CLO1).toBe(9.2)
    expect(scores.CLO5).toBe(8.6)
  })

  it('filterGroup giới hạn tập đợt, CLO ngoài nhóm không có khóa', () => {
    const onlyCk: AssessmentGroup[] = ['CK']
    expect(weightedCloAcross(course, results(), onlyCk)).toEqual({
      CLO2: 8,
      CLO3: 6.3,
      CLO4: 7.1,
      CLO5: 8.6
    })
  })

  it('đợt không có kết quả bị bỏ qua, không tính 0 vào mẫu số', () => {
    const withoutCk = results().filter((r) => r.dotDanhGiaId !== 'CK')
    const scores = weightedCloAcross(course, withoutCk)
    // CLO2 = (7,5·6 + 6,7·4)/10 = 7,18 → 7,2
    expect(scores.CLO2).toBe(7.2)
    expect(scores.CLO5).toBeUndefined()
  })

  it('không gom được mẫu nào thì trả Record rỗng', () => {
    expect(weightedCloAcross(course, [])).toEqual({})
  })
})
