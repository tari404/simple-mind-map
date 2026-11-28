import { downloadFlow, exportFlow, type FlowDocument } from '../core'

/** Kept in memory for the tab lifetime so Ctrl+S can overwrite the same file. */
let activeHandle: FileSystemFileHandle | null = null

export type SaveResult =
  | { mode: 'overwrite'; name: string }
  | { mode: 'file'; name: string }
  | { mode: 'download' }
  | { mode: 'cancelled' }

function suggestedName(doc: FlowDocument): string {
  const base = (doc.name || 'flow').replace(/[\\/:*?"<>|]/g, '_').trim() || 'flow'
  return `${base}.openpath.json`
}

export function supportsOverwriteSave(): boolean {
  try {
    return typeof window !== 'undefined' && 'showSaveFilePicker' in window && window.self === window.top
  } catch {
    return false
  }
}

export function clearSaveFileHandle(): void {
  activeHandle = null
}

export function hasSaveFileHandle(): boolean {
  return activeHandle !== null
}

async function ensureWritePermission(handle: FileSystemFileHandle): Promise<boolean> {
  const opts = { mode: 'readwrite' as const }
  if ((await handle.queryPermission(opts)) === 'granted') return true
  return (await handle.requestPermission(opts)) === 'granted'
}

async function writeText(handle: FileSystemFileHandle, text: string): Promise<void> {
  const writable = await handle.createWritable()
  await writable.write(text)
  await writable.close()
}

/**
 * Save to a real file when File System Access API is available.
 * - First save / forcePicker: native “Save As” dialog; selecting an existing file overwrites it.
 * - Later saves: rewrite the remembered handle (true overwrite, no (1)(2) downloads).
 * - Unsupported browsers / errors: fall back to classic download.
 */
export async function saveFlowToDisk(
  doc: FlowDocument,
  options: { forcePicker?: boolean } = {},
): Promise<SaveResult> {
  const text = exportFlow(doc)
  const name = suggestedName(doc)

  if (!supportsOverwriteSave()) {
    downloadFlow(doc, name)
    return { mode: 'download' }
  }

  try {
    const needPicker = options.forcePicker || !activeHandle
    if (needPicker) {
      activeHandle = await window.showSaveFilePicker!({
        suggestedName: name,
        id: 'open-path-flow',
        types: [
          {
            description: 'Open Path 流程',
            accept: {
              'application/json': ['.json', '.openpath.json'],
            },
          },
        ],
      })
    }

    const handle = activeHandle
    if (!handle) {
      downloadFlow(doc, name)
      return { mode: 'download' }
    }

    if (!(await ensureWritePermission(handle))) {
      activeHandle = null
      downloadFlow(doc, name)
      return { mode: 'download' }
    }

    await writeText(handle, text)
    return {
      mode: options.forcePicker || needPicker ? 'file' : 'overwrite',
      name: handle.name,
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { mode: 'cancelled' }
    }
    // Stale handle / permission lost — clear and fall back
    activeHandle = null
    downloadFlow(doc, name)
    return { mode: 'download' }
  }
}
