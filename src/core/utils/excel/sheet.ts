import type ExcelJS from 'exceljs'
import { rowTexts } from './cell'
import { matchHeaders, type HeaderMatchResult } from './headerMatcher'
import { normalizeHeader } from '../values/normalizeVi'

/** Tìm sheet theo tên, bỏ qua hoa/thường và dấu. */
export const findSheet = (
  wb: ExcelJS.Workbook,
  sheetName: string
): ExcelJS.Worksheet | undefined => {
  const target = normalizeHeader(sheetName)
  return wb.worksheets.find((ws) => normalizeHeader(ws.name) === target)
}

interface HeaderRowResult {
  rowNumber: number
  headers: string[]
  match: HeaderMatchResult
}

/**
 * Dò hàng tiêu đề: quét `maxScanRows` dòng đầu, chọn dòng khớp nhiều cột chuẩn nhất.
 *
 * - Mỗi dòng được đọc tối đa `max(ws.columnCount, expectedColumns.length)` cột
 *   (phòng trường hợp cột chuẩn nhiều hơn cột có dữ liệu trong sheet).
 * - So sánh bằng `matchHeaders`, giữ dòng có mapping nhiều hơn; bằng điểm thì giữ dòng đầu.
 * - Chỉ nhận nếu khớp được ít nhất `min(2, expectedColumns.length)` cột — tránh coi
 *   một dòng dữ liệu tình cờ trùng vài từ là header.
 *
 * @returns `rowNumber` (1-based), `headers` (text cả dòng), `match`; `null` nếu không dòng nào đủ điều kiện.
 */
const findHeaderRow = (
  ws: ExcelJS.Worksheet,
  expectedColumns: string[],
  maxScanRows = 20
): HeaderRowResult | null => {
  const columnCount = Math.max(ws.columnCount, expectedColumns.length)
  let best: HeaderRowResult | null = null

  for (let r = 1; r <= Math.min(ws.rowCount, maxScanRows); r++) {
    const headers = rowTexts(ws.getRow(r), columnCount)
    const match = matchHeaders(headers, expectedColumns)
    if (!best || Object.keys(match.mapping).length > Object.keys(best.match.mapping).length) {
      best = { rowNumber: r, headers, match }
    }
  }

  if (!best) return null
  return Object.keys(best.match.mapping).length >= Math.min(2, expectedColumns.length) ? best : null
}

/** Kết quả đọc một sheet dạng bảng có schema cố định */
export interface TableReadResult {
  rowNumber: number
  /** Tiêu đề thực tế của file, giữ đúng thứ tự cột */
  headerTexts: string[]
  /** Tên cột chuẩn -> chỉ số cột (0-based) */
  mapping: Record<string, number>
  /** Tên cột thiếu -> tên gần giống trong file */
  suggestions: Record<string, string>
  /** Số dòng Excel (1-based) của các dòng dữ liệu không rỗng dưới header */
  rows: number[]
}

export interface ReadTableOptions {
  maxScanRows?: number
  /** Tạo loại lỗi phù hợp với ngữ cảnh gọi (mặc định `Error`). */
  makeError?: (message: string) => Error
  /** Cột dò nếu có nhưng không bắt buộc phải xuất hiện trong file */
  optionalColumns?: string[]
}

/**
 * Đọc một sheet dạng bảng có schema cố định.
 *
 * Quy trình:
 * 1. Gộp `columns` (bắt buộc) với `optionalColumns` (dò nếu có) để tìm header.
 * 2. Dò header bằng `findHeaderRow`; không thấy thì ném lỗi kèm danh sách cột cần có.
 * 3. Thiếu cột **bắt buộc** thì ném lỗi, kèm gợi ý tên gần giống nếu có. Cột tùy chọn
 *    thiếu thì bỏ qua, không lỗi.
 * 4. Thu các dòng phía dưới header có ít nhất 1 ô không rỗng.
 *
 * @param columns - cột bắt buộc phải có trong file
 * @param sheetName - chỉ dùng để viết thông báo lỗi
 * @param options.makeError - tạo loại lỗi theo ngữ cảnh gọi (mặc định `Error`)
 * @param options.optionalColumns - cột dò nếu có, không bắt buộc xuất hiện
 * @param options.maxScanRows - số dòng đầu để dò header (mặc định 20)
 * @returns `rowNumber` (1-based), `headerTexts`, `mapping` (chỉ số cột 0-based),
 *   `suggestions`, và `rows` = số dòng Excel (1-based) của dữ liệu không rỗng.
 * @throws Lỗi do `makeError` tạo, khi không tìm thấy header hoặc thiếu cột bắt buộc.
 */
export const readTable = (
  ws: ExcelJS.Worksheet,
  columns: string[],
  sheetName: string,
  options: ReadTableOptions = {}
): TableReadResult => {
  const makeError = options.makeError ?? ((message: string) => new Error(message))
  const optionalColumns = (options.optionalColumns ?? []).filter(
    (column) => !columns.includes(column)
  )
  const expectedColumns = [...columns, ...optionalColumns]
  const header = findHeaderRow(ws, expectedColumns, options.maxScanRows)
  if (!header) {
    throw makeError(
      `Không tìm thấy hàng tiêu đề của sheet ${sheetName}. Cần tối thiểu các cột: ${columns.join(', ')}`
    )
  }

  const missingRequired = header.match.missing.filter((column) => columns.includes(column))
  if (missingRequired.length > 0) {
    const missing = missingRequired
      .map((column) => {
        const suggestion = header.match.suggestions[column]
        return suggestion ? `"${column}" (gợi ý: "${suggestion}")` : `"${column}"`
      })
      .join(', ')
    throw makeError(`Thiếu cột ${missing} trong sheet ${sheetName}.`)
  }

  const rows: number[] = []
  for (let r = header.rowNumber + 1; r <= ws.rowCount; r++) {
    const texts = rowTexts(ws.getRow(r), ws.columnCount)
    if (texts.some((t) => t.trim() !== '')) rows.push(r)
  }

  return {
    rowNumber: header.rowNumber,
    headerTexts: header.headers,
    mapping: header.match.mapping,
    suggestions: header.match.suggestions,
    rows
  }
}
