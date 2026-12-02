import { describe, expect, it } from 'vitest'
import { calculateCellScores } from '@core/calculator/cell'
import type {
  AssessmentComponent,
  AssessmentResult,
  Course,
  StudentAssessmentEntry,
  StudentAttendanceMark,
  StudentCourseScoreRecord,
  StudentQuestionScore
} from '@core/types'
import { buildMockCourse } from '../../../fixtures/mockClass'

const GKT_BLOCKS: Array<[string, number, number]> = [
  ['CLO2', 1, 12],
  ['CLO3', 13, 28],
  ['CLO4', 29, 40]
]

const gktColumn = (c: number): string => `GKT_C${String(c).padStart(2, '0')}`

/** 12 buổi; ký hiệu không truyền mặc định 'X'. */
const attendance = (...symbols: string[]): StudentAttendanceMark[] =>
  symbols.map((kyHieu, i) => ({ buoiDiemDanhId: `Buổi ${i + 1}`, kyHieu }))

const allX = (): StudentAttendanceMark[] => attendance(...Array(12).fill('X'))

/** 40 câu TN, chia khối CLO; câu sai nằm đầu khối. */
const gktScores = (dung: Record<'CLO2' | 'CLO3' | 'CLO4', number>): StudentQuestionScore[] => {
  const result: StudentQuestionScore[] = []
  for (const [clo, from, to] of GKT_BLOCKS) {
    const size = to - from + 1
    const wrong = size - dung[clo as 'CLO2' | 'CLO3' | 'CLO4']
    for (let i = 0; i < size; i++) {
      result.push({ questionId: gktColumn(from + i), diem: i < wrong ? 0 : 0.25 })
    }
  }
  return result
}

const byColumns = (
  prefix: string,
  values: StudentQuestionScore['diem'][]
): StudentQuestionScore[] => values.map((diem, i) => ({ questionId: `${prefix}_C${i + 1}`, diem }))

const gktEntry = (
  deId: string,
  dung: Record<'CLO2' | 'CLO3' | 'CLO4', number>
): StudentAssessmentEntry => ({
  cachNhapDiem: 'QUESTION_SCORE',
  dotDanhGiaId: 'GKT',
  deId,
  diemTheoCau: gktScores(dung)
})

const gtxEntry = (values: StudentQuestionScore['diem'][]): StudentAssessmentEntry => ({
  cachNhapDiem: 'QUESTION_SCORE',
  dotDanhGiaId: 'GTX',
  deId: 'GTX_D2',
  diemTheoCau: byColumns('GTX', values)
})

const ckEntry = (values: StudentQuestionScore['diem'][]): StudentAssessmentEntry => ({
  cachNhapDiem: 'QUESTION_SCORE',
  dotDanhGiaId: 'CK',
  deId: 'CK_D3',
  diemTheoCau: byColumns('CK', values)
})

const attendanceEntry = (marks: StudentAttendanceMark[]): StudentAssessmentEntry => ({
  cachNhapDiem: 'ATTENDANCE',
  dotDanhGiaId: 'CC',
  diemDanh: marks
})

const buildRecord = (entries: StudentAssessmentEntry[]): StudentCourseScoreRecord => ({
  id: 'record-1',
  sinhVienId: 'SV1',
  hocPhanId: 'KTLT101',
  diemTheoDotDanhGia: entries
})

/** Dữ liệu đầy đủ, kết quả đối chiếu tay trong ví dụ mẫu. */
const baselineRecord = (): StudentCourseScoreRecord =>
  buildRecord([
    attendanceEntry(attendance(...Array(10).fill('X'), 'V-CP', 'V-CP')),
    gktEntry('GKT_D1', { CLO2: 9, CLO3: 12, CLO4: 6 }),
    gtxEntry([2, 2, 1.5, 2]),
    ckEntry([2, 1.5, 1, 1.25, 1.5])
  ])

const dotResult = (results: AssessmentResult[], dotId: string): AssessmentResult => {
  const found = results.find((r) => r.dotDanhGiaId === dotId)
  if (!found) throw new Error(`Không có đợt ${dotId}`)
  return found
}

const cellScore = (results: AssessmentResult[], dotId: string, cloId: string): number => {
  const cell = dotResult(results, dotId).clo.find((c) => c.cloId === cloId)
  if (!cell) throw new Error(`Không có ô ${dotId}/${cloId}`)
  return cell.diem
}

const issueCodes = (ctx: ReturnType<typeof calculateCellScores>): Array<string | undefined> =>
  ctx.issues.map((i) => i.code)

const courseWithDots = (...dots: AssessmentComponent[]): Course => ({
  ...buildMockCourse(),
  dotDanhGia: dots
})

const questionDot = (overrides: Partial<AssessmentComponent> = {}): AssessmentComponent => ({
  id: 'GK',
  tenDotDanhGia: 'GK một đề',
  nhom: 'GK',
  cachNhapDiem: 'QUESTION_SCORE',
  trongSoPhanTram: 100,
  cloList: [{ cloId: 'CLO2', tyLePhanBo: 100 }],
  maDeList: [
    {
      id: 'GK_D1',
      maDe: 'D1',
      cauHoi: [{ id: 'GK_C1', cau: 'Câu 1', cloId: 'CLO2', diemToiDa: 10, loai: 'TL' }]
    }
  ],
  ...overrides
})

describe('calculateCellScores — dữ liệu đầy đủ', () => {
  const course = buildMockCourse()
  const ctx = calculateCellScores(course, baselineRecord())

  it('sinh đủ 4 đợt, đúng thứ tự cấu hình', () => {
    expect(ctx.dotResults.map((r) => r.dotDanhGiaId)).toEqual(['CC', 'GKT', 'GTX', 'CK'])
  })

  it('điểm chuyên cần: (10×1 + 2×0.5)/12 × 10', () => {
    const cc = dotResult(ctx.dotResults, 'CC')
    expect(cc.clo.map((c) => c.cloId)).toEqual(['CLO1'])
    expect(cc.clo[0].diem).toBe(9.2)
    expect(cc.clo[0].diemTho).toBeCloseTo(9.1667, 4)
    expect(cc.diem).toBe(9.2)
  })

  it('điểm ô GKT theo trung bình tỷ lệ từng câu', () => {
    expect(cellScore(ctx.dotResults, 'GKT', 'CLO2')).toBe(7.5)
    expect(cellScore(ctx.dotResults, 'GKT', 'CLO3')).toBe(7.5)
    expect(cellScore(ctx.dotResults, 'GKT', 'CLO4')).toBe(5)
  })

  it('điểm ô GTX, CLO4 là trung bình 2 câu cùng CLO', () => {
    expect(cellScore(ctx.dotResults, 'GTX', 'CLO2')).toBe(6.7)
    expect(cellScore(ctx.dotResults, 'GTX', 'CLO3')).toBe(8)
    expect(cellScore(ctx.dotResults, 'GTX', 'CLO4')).toBe(7.8)
  })

  it('điểm ô CK, câu 6.25 làm tròn half-up lên 6.3', () => {
    expect(cellScore(ctx.dotResults, 'CK', 'CLO2')).toBe(8)
    expect(cellScore(ctx.dotResults, 'CK', 'CLO3')).toBe(6.3)
    expect(cellScore(ctx.dotResults, 'CK', 'CLO4')).toBe(7.1)
    expect(cellScore(ctx.dotResults, 'CK', 'CLO5')).toBe(8.6)
  })

  it('điểm đợt là trung bình có trọng số tyLePhanBo, làm tròn từng bậc', () => {
    expect(dotResult(ctx.dotResults, 'GKT').diem).toBe(6.8)
    expect(dotResult(ctx.dotResults, 'GTX').diem).toBe(7.6)
    expect(dotResult(ctx.dotResults, 'CK').diem).toBe(7.4)
  })

  it('không cảnh báo, không bật cờ', () => {
    expect(ctx.issues).toEqual([])
    expect(ctx.hasMissingData).toBe(false)
    expect(ctx.isAbsentFinal).toBe(false)
  })

  it('đếm vắng có phép, không phép', () => {
    expect(ctx.attendance).toEqual({ soVangKhongPhep: 0, soVangCoPhep: 2 })
  })
})

describe('calculateCellScores — thiếu dữ liệu theo đợt', () => {
  it('thiếu đợt CK → 0 điểm, MISSING_FINAL_ENTRY, bật cả hai cờ', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([attendanceEntry(allX()), gktEntry('GKT_D1', { CLO2: 9, CLO3: 12, CLO4: 6 })])
    )
    const ck = dotResult(ctx.dotResults, 'CK')
    expect(ck.diem).toBe(0)
    expect(ck.clo.map((c) => c.diem)).toEqual([0, 0, 0, 0])
    expect(issueCodes(ctx)).toEqual(['MISSING_ASSESSMENT', 'MISSING_FINAL_ENTRY'])
    expect(ctx.hasMissingData).toBe(true)
    expect(ctx.isAbsentFinal).toBe(true)
  })

  it('thiếu đợt GK → MISSING_ASSESSMENT, chỉ bật cờ thiếu dữ liệu', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(allX()),
        gtxEntry([2, 2, 1.5, 2]),
        ckEntry([2, 1.5, 1, 1.25, 1.5])
      ])
    )
    expect(issueCodes(ctx)).toEqual(['MISSING_ASSESSMENT'])
    expect(ctx.hasMissingData).toBe(true)
    expect(ctx.isAbsentFinal).toBe(false)
  })

  it('đợt thiếu dữ liệu giữ nguyên các CLO trong cloList', () => {
    const ctx = calculateCellScores(buildMockCourse(), buildRecord([attendanceEntry(allX())]))
    expect(dotResult(ctx.dotResults, 'GKT').clo.map((c) => c.cloId)).toEqual([
      'CLO2',
      'CLO3',
      'CLO4'
    ])
  })
})

describe('calculateCellScores — vắng thi', () => {
  it('CK toàn VT → mọi ô 0, bật vắng cuối kỳ', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(allX()),
        gktEntry('GKT_D1', { CLO2: 9, CLO3: 12, CLO4: 6 }),
        gtxEntry([2, 2, 1.5, 2]),
        ckEntry(['VT', 'VT', 'VT', 'VT', 'VT'])
      ])
    )
    expect(dotResult(ctx.dotResults, 'CK').clo.map((c) => c.diem)).toEqual([0, 0, 0, 0])
    expect(issueCodes(ctx)).toEqual(Array(4).fill('ABSENT_FINAL_EXAM'))
    expect(ctx.hasMissingData).toBe(false)
    expect(ctx.isAbsentFinal).toBe(true)
  })

  it('vắng đợt GK → ABSENT_ASSESSMENT nhưng không bật cờ nào (hành vi hiện tại)', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(allX()),
        gktEntry('GKT_D1', { CLO2: 9, CLO3: 12, CLO4: 6 }),
        gtxEntry(['VT', 2, 1.5, 2]),
        ckEntry([2, 1.5, 1, 1.25, 1.5])
      ])
    )
    expect(issueCodes(ctx)).toContain('ABSENT_ASSESSMENT')
    expect(ctx.hasMissingData).toBe(false)
    expect(ctx.isAbsentFinal).toBe(false)
  })
})

describe('calculateCellScores — mã đề', () => {
  it('mã đề rỗng → UNKNOWN_EXAM_VARIANT, 0 điểm, bật cờ thiếu dữ liệu', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(allX()),
        gktEntry('', { CLO2: 9, CLO3: 12, CLO4: 6 }),
        gtxEntry([2, 2, 1.5, 2]),
        ckEntry([2, 1.5, 1, 1.25, 1.5])
      ])
    )
    const gkt = dotResult(ctx.dotResults, 'GKT')
    expect(gkt.clo.map((c) => c.diem)).toEqual([0, 0, 0])
    expect(issueCodes(ctx)).toContain('UNKNOWN_EXAM_VARIANT')
    expect(ctx.hasMissingData).toBe(true)
  })

  it('mã đề không có trong cấu hình → UNKNOWN_EXAM_VARIANT', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(allX()),
        gktEntry('D9', { CLO2: 9, CLO3: 12, CLO4: 6 }),
        gtxEntry([2, 2, 1.5, 2]),
        ckEntry([2, 1.5, 1, 1.25, 1.5])
      ])
    )
    expect(issueCodes(ctx)).toContain('UNKNOWN_EXAM_VARIANT')
  })

  it('đợt chưa khai báo mã đề → MISSING_EXAM_VARIANT', () => {
    const dot = questionDot({ maDeList: [] })
    const ctx = calculateCellScores(
      courseWithDots(dot),
      buildRecord([
        { cachNhapDiem: 'QUESTION_SCORE', dotDanhGiaId: 'GK', deId: '', diemTheoCau: [] }
      ])
    )
    expect(issueCodes(ctx)).toEqual(['MISSING_EXAM_VARIANT'])
    expect(cellScore(ctx.dotResults, 'GK', 'CLO2')).toBe(0)
    expect(ctx.hasMissingData).toBe(true)
  })

  it('CLO không có câu hỏi trong đề → ô 0, không cảnh báo', () => {
    const dot = questionDot({
      cloList: [
        { cloId: 'CLO2', tyLePhanBo: 50 },
        { cloId: 'CLO4', tyLePhanBo: 50 }
      ]
    })
    const ctx = calculateCellScores(
      courseWithDots(dot),
      buildRecord([
        {
          cachNhapDiem: 'QUESTION_SCORE',
          dotDanhGiaId: 'GK',
          deId: 'GK_D1',
          diemTheoCau: [{ questionId: 'GK_C1', diem: 10 }]
        }
      ])
    )
    expect(cellScore(ctx.dotResults, 'GK', 'CLO2')).toBe(10)
    expect(cellScore(ctx.dotResults, 'GK', 'CLO4')).toBe(0)
    expect(ctx.issues).toEqual([])
  })
})

describe('calculateCellScores — cách nhập điểm', () => {
  it('cách nhập lệch khai báo → ENTRY_MODE_MISMATCH, vẫn dùng dữ liệu nhập', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(allX()),
        {
          cachNhapDiem: 'DIRECT_CLO_SCORE',
          dotDanhGiaId: 'GKT',
          diemTheoClo: [
            { cloId: 'CLO2', diem: 9 },
            { cloId: 'CLO3', diem: 8 },
            { cloId: 'CLO4', diem: 7 }
          ]
        },
        gtxEntry([2, 2, 1.5, 2]),
        ckEntry([2, 1.5, 1, 1.25, 1.5])
      ])
    )
    expect(issueCodes(ctx)).toContain('ENTRY_MODE_MISMATCH')
    expect(cellScore(ctx.dotResults, 'GKT', 'CLO2')).toBe(9)
    expect(ctx.hasMissingData).toBe(false)
    expect(ctx.isAbsentFinal).toBe(false)
  })

  it('nhập trực tiếp thiếu CLO → MISSING_CLO_SCORE, bật cờ thiếu dữ liệu', () => {
    const dot = questionDot({
      nhom: 'CK',
      cachNhapDiem: 'DIRECT_CLO_SCORE',
      cloList: [
        { cloId: 'CLO2', tyLePhanBo: 50 },
        { cloId: 'CLO4', tyLePhanBo: 50 }
      ]
    })
    const ctx = calculateCellScores(
      courseWithDots(dot),
      buildRecord([
        {
          cachNhapDiem: 'DIRECT_CLO_SCORE',
          dotDanhGiaId: 'GK',
          diemTheoClo: [{ cloId: 'CLO2', diem: 9 }]
        }
      ])
    )
    expect(issueCodes(ctx)).toEqual(['MISSING_CLO_SCORE'])
    expect(dotResult(ctx.dotResults, 'GK').diem).toBe(4.5)
    expect(ctx.hasMissingData).toBe(true)
  })

  it('nhập trực tiếp ở đợt CK có VT → ABSENT_FINAL_EXAM, bật vắng cuối kỳ', () => {
    const dot = questionDot({
      nhom: 'CK',
      cachNhapDiem: 'DIRECT_CLO_SCORE',
      cloList: [{ cloId: 'CLO2', tyLePhanBo: 100 }]
    })
    const ctx = calculateCellScores(
      courseWithDots(dot),
      buildRecord([
        {
          cachNhapDiem: 'DIRECT_CLO_SCORE',
          dotDanhGiaId: 'GK',
          diemTheoClo: [{ cloId: 'CLO2', diem: 'VT' }]
        }
      ])
    )
    expect(issueCodes(ctx)).toEqual(['ABSENT_FINAL_EXAM'])
    expect(ctx.hasMissingData).toBe(false)
    expect(ctx.isAbsentFinal).toBe(true)
  })
})

describe('calculateCellScores — điểm danh', () => {
  it('ký hiệu lạ bị tính hệ số 0 và cảnh báo', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(attendance(...Array(11).fill('X'), 'P')),
        gktEntry('GKT_D1', { CLO2: 9, CLO3: 12, CLO4: 6 }),
        gtxEntry([2, 2, 1.5, 2]),
        ckEntry([2, 1.5, 1, 1.25, 1.5])
      ])
    )
    expect(issueCodes(ctx)).toEqual(['UNKNOWN_ATTENDANCE_SYMBOL'])
    expect(dotResult(ctx.dotResults, 'CC').diem).toBe(9.2)
    expect(ctx.hasMissingData).toBe(false)
  })

  it('gộp số vắng nếu nhiều đợt điểm danh', () => {
    const cc1 = {
      ...questionDot(),
      id: 'CC1',
      nhom: 'CC' as const,
      cachNhapDiem: 'ATTENDANCE' as const
    }
    const cc2 = {
      ...questionDot(),
      id: 'CC2',
      nhom: 'CC' as const,
      cachNhapDiem: 'ATTENDANCE' as const
    }
    const ctx = calculateCellScores(
      courseWithDots(cc1, cc2),
      buildRecord([
        { cachNhapDiem: 'ATTENDANCE', dotDanhGiaId: 'CC1', diemDanh: attendance('X', 'V', 'V-CP') },
        { cachNhapDiem: 'ATTENDANCE', dotDanhGiaId: 'CC2', diemDanh: attendance('X', 'V', '') }
      ])
    )
    expect(ctx.attendance).toEqual({ soVangKhongPhep: 2, soVangCoPhep: 1 })
  })
})

describe('calculateCellScores — câu hỏi thiếu điểm', () => {
  it('câu trống → MISSING_QUESTION_SCORE, bật cờ thiếu dữ liệu', () => {
    const ctx = calculateCellScores(
      buildMockCourse(),
      buildRecord([
        attendanceEntry(allX()),
        gktEntry('GKT_D1', { CLO2: 9, CLO3: 12, CLO4: 6 }),
        gtxEntry([2, 2, 1.5, 2]),
        ckEntry([2, 1.5, 1, 1.25, null])
      ])
    )
    expect(issueCodes(ctx)).toContain('MISSING_QUESTION_SCORE')
    expect(cellScore(ctx.dotResults, 'CK', 'CLO5')).toBe(0)
    expect(ctx.hasMissingData).toBe(true)
    expect(ctx.isAbsentFinal).toBe(false)
  })
})
