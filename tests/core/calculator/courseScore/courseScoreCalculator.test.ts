import { describe, it, expect } from 'vitest'
import { calculateEvaluation } from '@core/index'
import { HUNG_COURSE, HUNG_SCORE_RECORD, HUNG_STUDENT_ROW } from '../../../fixtures/goldenQd450Data'
import type { Course } from '@core/types'

const HUNG_STUDENT = HUNG_STUDENT_ROW.sinhVien

describe('calculateCourseScores — đối soát QD450 với RAW_POINTS', () => {
  it('tính điểm thô theo đợt và cảnh báo lệch (Hùng: 6.3 vs 6.7)', () => {
    // Điểm thô = Σ điểm đợt × trọng số đợt: 0.02*10 + 0.02*7.5 + 0.18*7.033 + 0.18*6.4 + 0.6*5.9 = 6.308
    // Lệch 0.4 so với QĐ450 (6.7) nên phải sinh cảnh báo.
    const result = calculateEvaluation(HUNG_COURSE, [HUNG_STUDENT], [HUNG_SCORE_RECORD])
    const hung = result.sinhVien[0]

    expect(hung.diemHocPhanRawPoints).toBe(6.3)
    const warning = hung.canhBao.find((issue) => issue.code === 'SCORE_DIFFERENCE')
    expect(warning).toBeDefined()
    expect(warning?.message).toContain('lệch')
  })
})

describe('calculateCourseScores — học phần thực hành', () => {
  it('C_hp = Σ điểm CLO × trọng số CLO (tổng 100%)', () => {
    // Trọng số CLO: 20/10/10/10/20/10/20 (%)
    const weights = [20, 10, 10, 10, 20, 10, 20]
    const thucHanhCourse: Course = {
      ...HUNG_COURSE,
      loaiHp: 'thuc_hanh',
      cloList: HUNG_COURSE.cloList.map((clo, i) => ({
        ...clo,
        trongSoClo: weights[i]
      }))
    }

    const result = calculateEvaluation(thucHanhCourse, [HUNG_STUDENT], [HUNG_SCORE_RECORD])
    const hung = result.sinhVien[0]

    // CLO = 7.3/6.1/7.3/5.6/6.6/4.4/8.8
    // C_hp = 0.2*7.3 + 0.1*6.1 + 0.1*7.3 + 0.1*5.6 + 0.2*6.6 + 0.1*4.4 + 0.2*8.8 = 6.9
    expect(hung.diemHocPhan).toBe(6.9)
  })
})
