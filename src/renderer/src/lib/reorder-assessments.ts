import type { EditorPlan } from '../components/screens/courses/course-editor-types'

/** Di chuyển cả nhóm dòng của một đợt, giữ thứ tự CLO trong từng đợt. */
export function reorderAssessments(
  rows: EditorPlan[],
  source: string,
  target: string,
  position: 'before' | 'after'
): EditorPlan[] {
  if (source === target) return rows

  const groups = new Map<string, EditorPlan[]>()
  for (const row of rows) {
    const group = groups.get(row.maDauDiem)
    if (group) group.push(row)
    else groups.set(row.maDauDiem, [row])
  }
  if (!groups.has(source) || !groups.has(target)) return rows

  const order = [...groups.keys()]
  const next = order.filter((code) => code !== source)
  next.splice(next.indexOf(target) + (position === 'after' ? 1 : 0), 0, source)
  if (next.every((code, index) => code === order[index])) return rows
  return next.flatMap((code) => groups.get(code)!)
}
