import type { Issue, IssueCode } from '../../types'

/** Cờ trạng thái SV suy ra từ mã issue — nguồn duy nhất, không gán tay ở các nhánh. */
const FLAG_BY_CODE: Partial<Record<IssueCode, { missing?: true; absentFinal?: true }>> = {
  MISSING_ASSESSMENT: { missing: true },
  MISSING_FINAL_ENTRY: { missing: true, absentFinal: true },
  MISSING_EXAM_VARIANT: { missing: true },
  UNKNOWN_EXAM_VARIANT: { missing: true },
  MISSING_QUESTION_SCORE: { missing: true },
  MISSING_CLO_SCORE: { missing: true },
  ABSENT_FINAL_EXAM: { absentFinal: true }
}

/** Suy ra `thieuDuLieu` / `vangThiCuoiKy` từ danh sách issue của một SV. */
export const deriveIssueFlags = (
  issues: Issue[]
): { hasMissingData: boolean; isAbsentFinal: boolean } => {
  const has = (flag: 'missing' | 'absentFinal') =>
    issues.some((issue) => issue.code !== undefined && FLAG_BY_CODE[issue.code]?.[flag] === true)
  return { hasMissingData: has('missing'), isAbsentFinal: has('absentFinal') }
}
