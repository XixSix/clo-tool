import { normalizeHeader } from '../values/normalizeVi'

/** Khoảng cách sửa, dùng để gợi ý tên cột gần giống. */
export const levenshtein = (a: string, b: string): number => {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const curr = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[b.length]
}

/** Tên gọi khác thường gặp của các cột chuẩn (đã chuẩn hoá). */
const HEADER_ALIASES: Record<string, string[]> = {
  masv: ['masinhvien', 'mssv', 'masosinhvien', 'masohoso', 'mahoso'],
  tt: ['stt', 'so'],
  hoten: ['hovaten'],
  made: ['de'],
  hinhthucthi: ['hinhthuc', 'hinhthucdanhgia'],
  nhom: ['nhomdanhgia'],
  trongsophantram: ['trongso', 'trongsopt', 'phantram'],
  diemtoida: ['diemmax', 'maxscore', 'toida'],
  macotdiem: ['macot', 'cotdiem'],
  madaudiem: ['daudiem'],
  bacnangluc: ['nangluc'],
  sotinchi: ['tinchi', 'stc'],
  loaihp: ['loaihocphan'],
  tenhp: ['tenhocphan'],
  mahp: ['mahocphan'],
  maquytac: ['quytac'],
  mota: ['diengiai']
}

const candidatesFor = (normalized: string): string[] => {
  return [normalized, ...(HEADER_ALIASES[normalized] ?? [])]
}

// "Họ và tên" không được dùng thay cho cột Ho/Ten riêng.
const MERGED_NAME_HEADERS = new Set(['hoten', 'hovaten'])
const MERGED_NAME_EXPECTED = new Set(['ho', 'ten'])

export interface HeaderMatchResult {
  /** Tên cột chuẩn -> chỉ số cột (0-based) trong file */
  mapping: Record<string, number>
  /** Tên cột chuẩn không ghép được với cột nào */
  missing: string[]
  /** Cột có trong file nhưng không khai báo */
  extraColumns: { index: number; header: string }[]
  /** Tên cột thiếu -> tên gần giống trong file (chỉ để gợi ý sửa) */
  suggestions: Record<string, string>
}

/**
 * Ghép danh sách cột chuẩn (`expectedColumns`) với tiêu đề thực tế của file.
 *
 * Chạy 3 lượt, mỗi cột thực tế chỉ được dùng cho tối đa 1 cột chuẩn (`used`):
 * 1. Trùng khít sau chuẩn hoá (kể cả tên gọi khác trong `HEADER_ALIASES`).
 * 2. Chứa nhau: `"Mã SV"` khớp `"Mã số sinh viên"` và ngược lại.
 *    Bỏ qua cột họ tên gộp (`Họ và tên`, `Họ tên`) khi đang tìm `Ho`/`Ten`.
 * 3. Gần giống (Levenshtein): chỉ ghi vào `suggestions` để báo "có phải ý là...?",
 *    KHÔNG tính là đã tìm thấy cột — cột đó vẫn nằm trong `missing`.
 *
 * @param actualHeaders - tiêu đề đọc từ file, undefined coi như rỗng
 * @param expectedColumns - tên cột chuẩn cần tìm
 * @returns Kết quả ghép cột; ý nghĩa từng field xem `HeaderMatchResult`.
 */
export const matchHeaders = (
  actualHeaders: (string | undefined)[],
  expectedColumns: string[]
): HeaderMatchResult => {
  const normalizedActual = actualHeaders.map((h) => normalizeHeader(h ?? ''))
  const mapping: Record<string, number> = {}
  const suggestions: Record<string, string> = {}
  const used = new Set<number>()

  for (const expected of expectedColumns) {
    const candidates = candidatesFor(normalizeHeader(expected))
    const idx = normalizedActual.findIndex((h, i) => !used.has(i) && candidates.includes(h))
    if (idx >= 0) {
      mapping[expected] = idx
      used.add(idx)
    }
  }

  for (const expected of expectedColumns) {
    if (mapping[expected] !== undefined) continue
    const candidates = candidatesFor(normalizeHeader(expected))
    const idx = normalizedActual.findIndex((h, i) => {
      if (used.has(i) || h.length === 0) return false
      if (MERGED_NAME_HEADERS.has(h) && MERGED_NAME_EXPECTED.has(normalizeHeader(expected))) {
        return false
      }
      return candidates.some((c) => h.includes(c) || c.includes(h))
    })
    if (idx >= 0) {
      mapping[expected] = idx
      used.add(idx)
    }
  }

  const missing: string[] = []
  for (const expected of expectedColumns) {
    if (mapping[expected] !== undefined) continue
    const candidates = candidatesFor(normalizeHeader(expected))
    let bestIdx = -1
    let bestDistance = Number.POSITIVE_INFINITY
    normalizedActual.forEach((h, i) => {
      if (used.has(i) || !h) return
      for (const candidate of candidates) {
        const distance = levenshtein(candidate, h)
        if (distance < bestDistance) {
          bestDistance = distance
          bestIdx = i
        }
      }
    })
    if (bestIdx >= 0 && bestDistance <= Math.max(2, Math.floor(candidates[0].length / 3))) {
      suggestions[expected] = actualHeaders[bestIdx] ?? ''
    }
    missing.push(expected)
  }

  const extraColumns: { index: number; header: string }[] = []
  actualHeaders.forEach((h, i) => {
    if (!used.has(i) && (h ?? '').trim() !== '') {
      extraColumns.push({ index: i, header: h ?? '' })
    }
  })

  return { mapping, missing, extraColumns, suggestions }
}
