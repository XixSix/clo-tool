import type ExcelJS from 'exceljs'
import type { GradeSheetMeta } from '../../types'
import { cellText, normalizeHeader } from '../../utils'
import { META_LABELS } from './helpers'

/**
 * Quét các dòng phía trên header để lấy thông tin lớp (học phần, lớp, GV, học kỳ...).
 *
 * Nhãn được so khớp sau chuẩn hoá với `META_LABELS`; giá trị là ô không rỗng đầu tiên
 * trong 4 cột bên phải nhãn. Field nào xuất hiện trước thì giữ giá trị đầu tiên.
 */
export const parseGradeSheetMeta = (ws: ExcelJS.Worksheet, headerRow: number): GradeSheetMeta => {
  const meta: GradeSheetMeta = {}

  for (let r = 1; r < headerRow; r++) {
    for (let c = 1; c <= ws.columnCount; c++) {
      const label = normalizeHeader(cellText(ws.getRow(r).getCell(c)))
      if (!label) continue

      const target = META_LABELS.find((m) => m.patterns.includes(label))
      if (!target) continue

      // Giá trị nằm bên phải nhãn (bỏ qua ô trống)
      for (let cc = c + 1; cc <= Math.min(ws.columnCount, c + 4); cc++) {
        const value = cellText(ws.getRow(r).getCell(cc)).trim()
        if (value) {
          if (!meta[target.key]) meta[target.key] = value
          break
        }
      }
    }
  }

  return meta
}
