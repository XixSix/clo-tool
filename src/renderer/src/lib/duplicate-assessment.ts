import type { EditorConfig } from '../components/screens/courses/course-editor-types'

/** Sao chép đợt, giữ trọng số và mã đề nhưng không dùng lại ID hay mã cột điểm. */
export function duplicateAssessment(
  config: EditorConfig,
  sourceCode: string
): {
  config: EditorConfig
  code: string
} {
  const rows = config.keHoachDanhGia.filter((p) => p.maDauDiem === sourceCode)
  if (!rows.length) throw new Error('Không tìm thấy đợt đánh giá cần nhân bản.')
  const plan = config.keHoachDanhGia
  let insertAt = plan.findIndex((row) => row.maDauDiem === sourceCode) + 1
  while (plan[insertAt]?.maDauDiem === sourceCode) insertAt++

  const used = new Set(config.keHoachDanhGia.map((p) => p.maDauDiem))
  let suffix = 1
  while (used.has(`${rows[0].nhom}${suffix}`)) suffix++
  const code = `${rows[0].nhom}${suffix}`
  const usedColumns = new Set(config.cauHoi.map((q) => q.maCotDiem))
  let index = 0
  const questions = config.cauHoi
    .filter((q) => q.maDauDiem === sourceCode)
    .map((q) => {
      let column: string
      do {
        column = `${code}_C${String(++index).padStart(2, '0')}`
      } while (usedColumns.has(column))
      usedColumns.add(column)
      return { ...q, _id: crypto.randomUUID(), maDauDiem: code, maCotDiem: column }
    })
  return {
    code,
    config: {
      ...config,
      keHoachDanhGia: [
        ...plan.slice(0, insertAt),
        ...rows.map((p) => ({
          ...p,
          _id: crypto.randomUUID(),
          maDauDiem: code,
          thanhPhan: `${p.thanhPhan || sourceCode} (bản sao)`
        })),
        ...plan.slice(insertAt)
      ],
      cauHoi: [...config.cauHoi, ...questions]
    }
  }
}
