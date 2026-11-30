import ExcelJS from 'exceljs'

/** Đọc file .xlsx thành Workbook. */
export const readWorkbook = async (filePath: string): Promise<ExcelJS.Workbook> => {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(filePath)
  return wb
}

/** Ghi workbook ra file, tự tạo thư mục cha. */
export const writeWorkbook = async (wb: ExcelJS.Workbook, filePath: string): Promise<void> => {
  const path = await import('node:path')
  const fs = await import('node:fs')
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  await wb.xlsx.writeFile(filePath)
}
