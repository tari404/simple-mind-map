import { importFlow, type FlowDocument } from '../core'

const STORAGE_KEY = 'open-path:session-draft'

export interface SessionDraft {
  version: 1
  doc: FlowDocument
  selectedId: string | null
  savedAt: number
}

export function loadSessionDraft(): SessionDraft | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SessionDraft>
    if (parsed.version !== 1 || typeof parsed.doc !== 'object' || !parsed.doc) {
      return null
    }
    // Re-validate through importFlow (stringify round-trip)
    const doc = importFlow(JSON.stringify(parsed.doc))
    const selectedId =
      typeof parsed.selectedId === 'string' && doc.nodes[parsed.selectedId]
        ? parsed.selectedId
        : doc.entryId
    return {
      version: 1,
      doc,
      selectedId,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    }
  } catch {
    return null
  }
}

export function saveSessionDraft(doc: FlowDocument, selectedId: string | null): void {
  try {
    const payload: SessionDraft = {
      version: 1,
      doc,
      selectedId,
      savedAt: Date.now(),
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Quota / private mode — ignore
  }
}

export function clearSessionDraft(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
