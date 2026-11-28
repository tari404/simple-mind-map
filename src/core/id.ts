import { nanoid } from 'nanoid'

export function createId(prefix = 'n'): string {
  return `${prefix}_${nanoid(8)}`
}
