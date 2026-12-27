import type { Document } from '@gltf-transform/core'
export const MOST: number
export const PASS: Readonly<Record<string, string>>
export function odd(list: ArrayLike<number>, size: number): { corners: number; first: number } | null
export function numbers(doc: Document): string[]
export function numbersIn(file: string): Promise<string[]>
export function numbersUnder(dir: string, pass?: Readonly<Record<string, string>>): Promise<string[]>
