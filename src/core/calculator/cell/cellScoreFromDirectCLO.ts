import type { StudentCLOScore } from '../../types'

/**
 * Điểm thô của MỘT ô (đợt, CLO) khi GV nhập trực tiếp điểm CLO (thang 0..10).
 *
 * - `VT` (vắng thi) → 0 điểm, `hasVT` để tầng trên báo vắng thi.
 * - Không có dòng điểm cho CLO → 0 điểm, `hasMissing` để cảnh báo.
 * - Không làm tròn: trả `rawScore` thô để caller tự áp `cheDoLamTron`.
 *
 * @returns `rawScore` (0..10, chưa làm tròn), kèm cờ vắng thi / thiếu dữ liệu
 */
export const cellScoreFromDirectCLO = (
  cloId: string,
  scores: StudentCLOScore[]
): { rawScore: number; hasVT: boolean; hasMissing: boolean } => {
  const raw = scores.find((s) => s.cloId === cloId)?.diem

  if (raw === 'VT') return { rawScore: 0, hasVT: true, hasMissing: false }
  if (raw === null || raw === undefined) return { rawScore: 0, hasVT: false, hasMissing: true }
  return { rawScore: raw, hasVT: false, hasMissing: false }
}
