/**
 * Nhóm CALCULATOR: toàn bộ công thức tính điểm (thuần TypeScript, 0 phụ thuộc Electron/React).
 *
 * - attendance/  : áp luật DIEM_DANH lên file điểm thô
 * - cell/        : điểm từng ô (đợt × CLO) + trọng số ô
 * - clo/         : gộp ô → CLO toàn kỳ / theo giai đoạn / TBC CLO
 * - group/       : gộp CLO → điểm nhóm CC/GK/CK
 * - courseScore/ : gộp nhóm → điểm học phần
 * - classSummary/: thống kê toàn lớp
 * - evaluate/    : orchestrator (1 sinh viên, cả học phần)
 * - plo/         : tính điểm và thống kê PLO thành phần
 */

export * from './attendance'
export * from './cell'
export * from './clo'
export * from './group'
export * from './courseScore'
export * from './classSummary'
export * from './evaluate'
export * from './plo'
