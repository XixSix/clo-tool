import type ExcelJS from 'exceljs'
import type { Course } from '../../types'
import { cellText, parseNumber } from '../../utils'
import { maxScoreByColumn } from '../../utils/courseModel'
import type { DeclaredMaxScoreResult } from './types'

/**
 * Đọc hàng "Điểm tối đa" nằm ngay dưới header, nếu nhận diện được.
 *
 * Hàng đó chỉ được coi là hàng max khi có căn cứ:
 * - có ô chứa chữ "tối đa", hoặc
 * - ô cột 1 (TT) trống và **mọi** cột điểm khai báo trong Course đều có số hợp lệ.
 *
 * Chỉ đọc các cột có trong `maxScoreByColumn`; ô trống/không phải số thì bỏ qua.
 * Nếu có hàng max, dòng SV đầu tiên lùi xuống 1.
 */
export const parseDeclaredMaxScores = (
  ws: ExcelJS.Worksheet,
  headerRow: number,
  course: Course,
  mapping: Record<string, number>
): DeclaredMaxScoreResult => {
  const scores: Record<string, number> = {}
  let firstStudentRow = headerRow + 1

  const maxByColumn = maxScoreByColumn(course)
  const maxRowTexts: string[] = []
  for (let c = 1; c <= ws.columnCount; c++) {
    maxRowTexts.push(cellText(ws.getRow(firstStudentRow).getCell(c)))
  }

  const isMaxRow =
    maxRowTexts.some((text) => /tối\s*đa|toi\s*da/i.test(text)) ||
    (maxRowTexts[0]?.trim() === '' &&
      Array.from(maxByColumn.keys()).every((maCot) => {
        const index = mapping[maCot]
        return (
          index !== undefined &&
          maxRowTexts[index] !== '' &&
          parseNumber(maxRowTexts[index]) !== null
        )
      }))

  if (!isMaxRow) return { diemToiDa: scores, dongSinhVienDau: firstStudentRow }

  for (const maCot of maxByColumn.keys()) {
    const index = mapping[maCot]
    if (index === undefined) continue

    const value = parseNumber(maxRowTexts[index])
    if (value !== null) scores[maCot] = value
  }

  firstStudentRow += 1
  return { diemToiDa: scores, dongSinhVienDau: firstStudentRow }
}
