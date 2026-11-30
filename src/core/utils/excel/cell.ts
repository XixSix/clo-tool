import ExcelJS from 'exceljs'
import { formatDate } from '../values/formatDate'

/** Text an toàn: ô gộp lấy giá trị ô gốc (ô không gộp thì master là chính nó), xử lý richText/hyperlink/formula/Date. */
export const cellText = (cell: ExcelJS.Cell | undefined): string => {
  if (!cell) return ''
  const targetCell = cell.master
  const value = targetCell.value

  if (value === null || value === undefined) return ''

  if (value instanceof Date) {
    return formatDate(value)
  }

  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText
        .map((part) => part.text)
        .join('')
        .trim()
    }

    if ('text' in value && value.text !== undefined) {
      return String(value.text).trim()
    }

    if ('result' in value && value.result !== undefined && value.result !== null) {
      const res = value.result
      if (res instanceof Date) return formatDate(res)
      if (typeof res === 'object' && 'error' in res) return String(res.error).trim()
      return String(res).trim()
    }

    if ('formula' in value) return ''

    if ('error' in value) return String(value.error).trim()
  }

  const formattedText = targetCell.text ?? String(value)
  return formattedText.trim()
}

/** Text của cả hàng, từ cột 1 đến `maxColumn`. */
export const rowTexts = (row: ExcelJS.Row, maxColumn: number): string[] => {
  const result: string[] = []
  for (let c = 1; c <= maxColumn; c++) {
    result.push(cellText(row.getCell(c)))
  }
  return result
}
