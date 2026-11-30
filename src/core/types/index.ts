/**
 * Barrel export cho toàn bộ Data Models & Interfaces của Core Engine
 *
 * Cấu trúc:
 * - course.ts        : Học phần, CLO, kế hoạch đánh giá và mã đề
 * - rule.ts          : Quy tắc nghiệp vụ & điểm danh
 * - student.ts       : Sinh viên và dữ liệu nhập điểm
 * - gradeSheet.ts    : Dữ liệu bảng điểm nhập vào đọc từ Excel
 * - result.ts        : Kết quả tính điểm từng sinh viên/học phần
 * - analysis.ts      : Phân tích, thống kê và dữ liệu báo cáo
 * - issue.ts         : Issue dùng chung (validator, calculator, parser)
 * - validation.ts    : Tên cũ `ValidationIssue` = alias của Issue
 * - phase.ts         : Giai đoạn nhập điểm (quá trình / cuối kỳ)
 */

export * from './course'
export * from './rule'
export * from './student'
export * from './gradeSheet'
export * from './result'
export * from './analysis'
export * from './issue'
export * from './validation'
export * from './phase'
