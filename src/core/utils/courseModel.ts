import type {
  AssessmentComponent,
  AssessmentGroup,
  Course,
  ExamQuestion,
  ExamVariant
} from '../types'

/** Câu hỏi kèm đợt đánh giá + mã đề chứa nó. */
export interface CourseQuestionRef {
  dot: AssessmentComponent
  de: ExamVariant
  cauHoi: ExamQuestion
}

/** Ánh xạ CLO trong đợt đánh giá kèm ngữ cảnh. */
export interface CourseCloMappingRef {
  dot: AssessmentComponent
  mappingId: string
  cloId: string
  tyLePhanBo: number
}

/** Mọi câu hỏi của học phần, duỗi theo thứ tự đợt → đề → câu. */
export const allQuestions = (course: Course): CourseQuestionRef[] => {
  const result: CourseQuestionRef[] = []
  for (const dot of course.dotDanhGia) {
    for (const de of dot.maDeList) {
      for (const cauHoi of de.cauHoi) {
        result.push({ dot, de, cauHoi })
      }
    }
  }
  return result
}

/** Mã cột điểm BẮT BUỘC trong file thô: id câu hỏi, hoặc id đợt nhập trực tiếp. */
export const scoreColumns = (course: Course): string[] => {
  const result: string[] = []
  for (const dot of course.dotDanhGia) {
    if (dot.cachNhapDiem === 'QUESTION_SCORE') {
      for (const de of dot.maDeList) {
        for (const cauHoi of de.cauHoi) {
          if (!result.includes(cauHoi.id)) result.push(cauHoi.id)
        }
      }
    } else if (dot.cachNhapDiem === 'DIRECT_CLO_SCORE') {
      if (!result.includes(dot.id)) result.push(dot.id)
    }
  }
  return result
}

/** Cột TÙY CHỌN `<đợt>_<CLO>`; thiếu thì lấy cột `<đợt>` chung. */
export const directCloColumns = (course: Course): string[] => {
  const result: string[] = []
  for (const dot of course.dotDanhGia) {
    if (dot.cachNhapDiem !== 'DIRECT_CLO_SCORE') continue
    for (const mapping of dot.cloList) {
      const column = `${dot.id}_${mapping.cloId}`
      if (!result.includes(column)) result.push(column)
    }
  }
  return result
}

/** Điểm tối đa theo từng mã cột điểm (giữ giá trị đầu tiên gặp). */
export const maxScoreByColumn = (course: Course): Map<string, number> => {
  const map = new Map<string, number>()
  for (const dot of course.dotDanhGia) {
    if (dot.cachNhapDiem === 'QUESTION_SCORE') {
      for (const de of dot.maDeList) {
        for (const cauHoi of de.cauHoi) {
          if (!map.has(cauHoi.id)) map.set(cauHoi.id, cauHoi.diemToiDa)
        }
      }
    } else if (dot.cachNhapDiem === 'DIRECT_CLO_SCORE') {
      if (!map.has(dot.id)) map.set(dot.id, 10)
      for (const mapping of dot.cloList) {
        const column = `${dot.id}_${mapping.cloId}`
        if (!map.has(column)) map.set(column, 10)
      }
    }
  }
  return map
}

/** Tổng điểm tối đa từng đề, khoá `đợtId|maDe`; mỗi câu chỉ cộng một lần. */
export const examMaxScores = (course: Course): Record<string, number> => {
  const result: Record<string, number> = {}
  for (const dot of course.dotDanhGia) {
    for (const de of dot.maDeList) {
      const columns = new Map<string, number>()
      for (const cauHoi of de.cauHoi) columns.set(cauHoi.id, cauHoi.diemToiDa)
      const total = Array.from(columns.values()).reduce((sum, v) => sum + v, 0)
      result[`${dot.id}|${de.maDe}`] = total
    }
  }
  return result
}

/** Trọng số toàn phần của từng CLO (% của điểm học phần). */
export const cloCourseWeights = (course: Course): Record<string, number> => {
  const weights: Record<string, number> = {}
  for (const dot of course.dotDanhGia) {
    for (const mapping of dot.cloList) {
      const w = (dot.trongSoPhanTram * mapping.tyLePhanBo) / 100
      weights[mapping.cloId] = (weights[mapping.cloId] ?? 0) + w
    }
  }
  return weights
}

/** Các đợt đánh giá thuộc một nhóm (CC / GK / CK). */
export const componentsByGroup = (
  course: Course,
  groups: AssessmentGroup[]
): AssessmentComponent[] => {
  return course.dotDanhGia.filter((dot) => groups.includes(dot.nhom))
}

/** CLO có mặt trong nhóm đánh giá, theo đúng thứ tự khai báo của học phần. */
export const cloIdsByGroup = (course: Course, groups: AssessmentGroup[]): string[] => {
  const found = new Set<string>()
  for (const dot of componentsByGroup(course, groups)) {
    for (const mapping of dot.cloList) found.add(mapping.cloId)
  }
  return course.cloList.filter((clo) => found.has(clo.id)).map((clo) => clo.id)
}

/** Toàn bộ ánh xạ CLO của học phần, duỗi theo đợt đánh giá. */
export const allCloMappings = (course: Course): CourseCloMappingRef[] => {
  const result: CourseCloMappingRef[] = []
  for (const dot of course.dotDanhGia) {
    for (const mapping of dot.cloList) {
      result.push({
        dot,
        mappingId: `${dot.id}_${mapping.cloId}`,
        cloId: mapping.cloId,
        tyLePhanBo: mapping.tyLePhanBo
      })
    }
  }
  return result
}
