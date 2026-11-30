import type ExcelJS from 'exceljs'
import type { Course } from '../../types'
import { readTable } from '../../utils/excel'
import { GradeSheetParseError } from './errors'
import { BASE_COLUMNS, scoreColumnsFromConfig } from './helpers'
import type { GradeSheetHeaderInfo } from './types'

export interface GradeSheetHeaderResult {
  header: GradeSheetHeaderInfo
  /** Cột điểm suy ra từ Course, phải kiểm tra tiếp bằng `assertScoreColumns` */
  scoreColumns: string[]
}

export interface ParseGradeSheetHeaderOptions {
  /** Bắt buộc cột Mã đề (dùng khi giai đoạn cuối kỳ có nhiều mã đề) */
  requireMaDe?: boolean
}

/**
 * Dò hàng tiêu đề với bộ cột `BASE_COLUMNS` + các cột điểm khai báo trong Course.
 *
 * Cột `Ma_De` luôn được dò; bắt buộc hay tùy chọn tùy `requireMaDe`.
 *
 * @throws GradeSheetParseError khi không tìm thấy header hoặc thiếu cột bắt buộc (lỗi từ `readTable`).
 */
export const parseGradeSheetHeader = (
  ws: ExcelJS.Worksheet,
  course: Course,
  options: ParseGradeSheetHeaderOptions = {}
): GradeSheetHeaderResult | null => {
  const scoreColumns = scoreColumnsFromConfig(course)
  const columns = [...BASE_COLUMNS, ...scoreColumns]
  if (options.requireMaDe) columns.push('Ma_De')

  const table = readTable(ws, columns, ws.name, {
    maxScanRows: 30,
    makeError: (message) => new GradeSheetParseError(message),
    optionalColumns: options.requireMaDe ? [] : ['Ma_De']
  })

  return {
    scoreColumns,
    header: {
      rowNumber: table.rowNumber,
      headers: table.headerTexts,
      mapping: table.mapping,
      suggestions: table.suggestions
    }
  }
}

/**
 * Bắt buộc mọi cột điểm trong Course đã được ghép với cột thực tế của file.
 *
 * @throws GradeSheetParseError ở cột thiếu đầu tiên, kèm gợi ý tên gần giống nếu có.
 */
export const assertScoreColumns = (header: GradeSheetHeaderInfo, scoreColumns: string[]): void => {
  for (const maCot of scoreColumns) {
    if (header.mapping[maCot] !== undefined) continue

    const suggestion = header.suggestions[maCot]
    const hint = suggestion ? ` Có phải bạn muốn đặt tên là "${suggestion}"?` : ''
    throw new GradeSheetParseError(
      `Thiếu cột điểm "${maCot}" khai báo trong cấu hình học phần.${hint}`
    )
  }
}
