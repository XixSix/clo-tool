import { describe, it, expect } from 'vitest'
import { calculateEvaluation, calculateGroupScores } from '@core/index'
import { HUNG_COURSE } from '../../../fixtures/goldenQd450Data'
import type { Student, StudentCourseScoreRecord } from '@core/types'

const absentStudent: Student = {
  id: 'SV_ABSENT',
  tt: 2,
  maSv: 'SV_ABSENT',
  ho: 'Trần Văn',
  ten: 'Vắng',
  hoTen: 'Trần Văn Vắng'
}

const absentRecord: StudentCourseScoreRecord = {
  id: 'SV_ABSENT_KTLT101',
  sinhVienId: 'SV_ABSENT',
  hocPhanId: 'KTLT101',
  diemTheoDotDanhGia: [
    {
      cachNhapDiem: 'DIRECT_CLO_SCORE',
      dotDanhGiaId: 'CC',
      diemTheoClo: [{ cloId: 'CLO3.1', diem: 10 }]
    },
    {
      cachNhapDiem: 'DIRECT_CLO_SCORE',
      dotDanhGiaId: 'TH',
      diemTheoClo: [{ cloId: 'CLO3.1', diem: 10 }]
    },
    {
      cachNhapDiem: 'QUESTION_SCORE',
      dotDanhGiaId: 'KT1',
      deId: 'KT1_D1',
      diemTheoCau: [
        { questionId: 'KT1_1.1', diem: 8 },
        { questionId: 'KT1_1.2', diem: 8 },
        { questionId: 'KT1_1.3', diem: 8 }
      ]
    },
    {
      cachNhapDiem: 'QUESTION_SCORE',
      dotDanhGiaId: 'KT2',
      deId: 'KT2_D1',
      diemTheoCau: [
        { questionId: 'KT2_1.4', diem: 8 },
        { questionId: 'KT2_2.1', diem: 8 },
        { questionId: 'KT2_2.2', diem: 8 }
      ]
    },
    {
      cachNhapDiem: 'QUESTION_SCORE',
      dotDanhGiaId: 'CK',
      deId: 'CK_D1',
      diemTheoCau: [
        { questionId: 'CK_1.1', diem: 'VT' },
        { questionId: 'CK_1.2', diem: 'VT' },
        { questionId: 'CK_1.3', diem: 'VT' },
        { questionId: 'CK_1.4', diem: 'VT' },
        { questionId: 'CK_2.1', diem: 'VT' },
        { questionId: 'CK_2.2', diem: 'VT' }
      ]
    }
  ]
}

describe('calculateEvaluation — vắng thi cuối kỳ', () => {
  it('VT toàn bộ CK → 0 điểm cuối kỳ, bật vangThiCuoiKy, HP = 4.4', () => {
    const result = calculateEvaluation(HUNG_COURSE, [absentStudent], [absentRecord])
    const student = result.sinhVien[0]
    const groups = calculateGroupScores(HUNG_COURSE, student.dotDanhGia)

    expect(student.vangThiCuoiKy).toBe(true)
    expect(groups.groupScores.CK.score).toBe(0)
    // 0.2*10 + 0.3*8 + 0.5*0 = 4.4
    expect(student.diemHocPhan).toBe(4.4)
  })
})
