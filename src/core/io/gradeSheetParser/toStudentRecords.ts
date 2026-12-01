import type {
  AssessmentComponent,
  AssessmentAttendanceSession,
  Course,
  ExamVariant,
  GradeSheetData,
  Student,
  StudentAssessmentEntry,
  StudentCourseScoreRecord
} from '../../types'

export interface ParsedCourseData {
  students: Student[]
  records: StudentCourseScoreRecord[]
}

/**
 * Chọn đề theo mã đề đọc từ Excel.
 *
 * - Đợt một đề: mọi giá trị (kể cả "ALL") đều quy về đề duy nhất.
 * - Đợt nhiều đề: khớp `maDe`, ngược lại trả undefined để tầng tính cảnh báo.
 * A1 (đọc cột Mã đề) chưa nối: hiện `maDeTheoDauDiem` luôn rỗng.
 */
const chooseVariant = (dot: AssessmentComponent, maDe?: string): ExamVariant | undefined => {
  if (dot.maDeList.length === 1) return dot.maDeList[0]

  const code = maDe?.trim()
  if (!code || code.toUpperCase() === 'ALL') return undefined
  return dot.maDeList.find((v) => v.maDe === code)
}

/** Buổi điểm danh của đợt: ưu tiên config trong Course, không có thì lấy theo file. */
const attendanceSessionsOf = (
  dot: AssessmentComponent,
  file: GradeSheetData
): AssessmentAttendanceSession[] => {
  if (dot.buoiDiemDanh && dot.buoiDiemDanh.length > 0) return dot.buoiDiemDanh
  return file.buoiDiemDanh.map((tenBuoi) => ({
    id: tenBuoi,
    tenBuoi
  }))
}

/**
 * Chuyển dữ liệu đọc từ file (`GradeSheetData`) sang model nghiệp vụ Student + record.
 *
 * Mỗi đợt đánh giá của Course sinh ra một entry theo `cachNhapDiem`:
 * - QUESTION_SCORE: điểm theo `ExamVariant.id` của đề SV làm; `deId` luôn là id thật.
 * - DIRECT_CLO_SCORE: ưu tiên cột `<đợt>_<CLO>`, thiếu thì lấy cột `<đợt>` chung.
 * - ATTENDANCE: ký hiệu điểm danh theo tên buổi; buổi không có trong file → `''`.
 */
export const buildStudentRecords = (course: Course, file: GradeSheetData): ParsedCourseData => {
  const students = file.sinhVien.map((row) => row.sinhVien)
  const records = file.sinhVien.map((row) => {
    const symbols = row.diemDanh ?? {}
    const entries: StudentAssessmentEntry[] = []

    for (const dot of course.dotDanhGia) {
      if (dot.cachNhapDiem === 'QUESTION_SCORE') {
        const maDe = row.diem.maDeTheoDauDiem?.[dot.id]
        const variant = chooseVariant(dot, maDe)
        const deId = variant?.id ?? maDe?.trim() ?? ''
        const questions = variant?.cauHoi ?? []

        entries.push({
          cachNhapDiem: 'QUESTION_SCORE',
          dotDanhGiaId: dot.id,
          deId,
          diemTheoCau: questions.map((q) => ({
            questionId: q.id,
            diem: row.diem.diemCacCot[q.id] ?? null
          }))
        })
      } else if (dot.cachNhapDiem === 'DIRECT_CLO_SCORE') {
        entries.push({
          cachNhapDiem: 'DIRECT_CLO_SCORE',
          dotDanhGiaId: dot.id,
          diemTheoClo: dot.cloList.map((mapping) => ({
            cloId: mapping.cloId,
            diem:
              row.diem.diemCacCot[`${dot.id}_${mapping.cloId}`] ??
              row.diem.diemCacCot[dot.id] ??
              null
          }))
        })
      } else {
        const sessions = attendanceSessionsOf(dot, file)
        entries.push({
          cachNhapDiem: 'ATTENDANCE',
          dotDanhGiaId: dot.id,
          diemDanh: sessions.map((session) => ({
            buoiDiemDanhId: session.id,
            kyHieu: symbols[session.tenBuoi] ?? ''
          }))
        })
      }
    }

    return {
      id: `${row.sinhVien.id}_${course.id}`,
      sinhVienId: row.sinhVien.id,
      hocPhanId: course.id,
      diemTheoDotDanhGia: entries,
      ghiChu: row.ghiChu
    }
  })

  return { students, records }
}
