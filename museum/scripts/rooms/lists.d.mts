export function cellsFromSteps(steps: { part: string; near: number; middle: number; at?: number[]; sector?: number[] }[], wide?: Record<string, number>): Record<string, [number, number]>
export function widths(nodes: readonly object[]): Record<string, number>
export function cellsOf(lists: { files: string[]; metres?: Record<string, number[]>; cells?: Record<string, number[]> }, cells: readonly string[]): Record<string, number[]>
