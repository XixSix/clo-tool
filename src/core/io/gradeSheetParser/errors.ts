import type { IssueCode } from '../../types'

/** Lỗi cấu trúc khi đọc file điểm thô; lỗi nghiệp vụ (ngưỡng, trọng số...) vẫn thuộc validator. */
export class GradeSheetParseError extends Error {
  readonly code: IssueCode

  constructor(message: string, code: IssueCode = 'PARSE_ERROR') {
    super(message)
    this.name = 'GradeSheetParseError'
    this.code = code
  }
}
