import type { FlowController } from './useFlow'

interface Props {
  flow: FlowController
}

export function Toolbar({ flow }: Props) {
  const { doc } = flow

  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <span className="brand-mark" aria-hidden />
        <div className="brand-text">
          <strong>Open Path</strong>
          <input
            className="flow-name"
            value={doc.name}
            onChange={(e) => flow.rename(e.target.value)}
            aria-label="流程名称"
          />
        </div>
      </div>

      <div className="toolbar-group">
        <button type="button" onClick={flow.newEmpty} title="新建空流程">
          新建
        </button>
        <button type="button" onClick={flow.loadDemo} title="加载示例">
          示例
        </button>
        <button type="button" onClick={flow.triggerImport}>
          导入
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => void flow.save()}
          title={
            flow.canOverwriteSave
              ? '保存到本地文件；选定后可覆盖写入 (⌘/Ctrl+S)'
              : '下载保存；当前浏览器无法覆盖同名文件 (⌘/Ctrl+S)'
          }
        >
          保存
        </button>
        <button
          type="button"
          onClick={() => void flow.saveAs()}
          title={
            flow.canOverwriteSave
              ? '另选路径保存（可覆盖已有文件）'
              : '下载导出 JSON'
          }
        >
          {flow.canOverwriteSave ? '另存为' : '导出'}
        </button>
        <input
          ref={flow.fileInputRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void flow.handleImportFile(file)
            e.target.value = ''
          }}
        />
      </div>

      <div className="toolbar-group">
        <button
          type="button"
          disabled={!flow.canUndo}
          onClick={flow.undo}
          title="撤销 (⌘/Ctrl+Z)"
        >
          撤销
        </button>
        <button
          type="button"
          disabled={!flow.canRedo}
          onClick={flow.redo}
          title="重做 (⌘/Ctrl+⇧Z)"
        >
          重做
        </button>
        <button type="button" onClick={flow.layout}>
          自动排布
        </button>
      </div>
    </header>
  )
}
