# Open Path

可编辑的抉择流程图工具：从**输入**出发，经**抉择 / 信息**节点，到达**输出**终点。支持编辑、导入、导出。

## 架构

```
src/
  core/          # headless 流程框架（无 UI 依赖）
    types.ts     # 文档 / 节点 / 边模型
    create.ts    # 空流程 & 示例
    operations.ts# 增删改、连线、分支
    queries.ts   # 查询与校验
    serialize.ts # JSON 导入导出
    layout.ts    # 自动排布
  ui/            # React UI 层（可替换）
    useFlow.ts   # 将 core 接到 React 状态 / 历史
    FlowEditor.tsx
    ...
```

`core` 只操作纯数据文档；换 UI 风格时保留 `core`，重写 `ui` 即可。

## 节点类型

| 类型 | 说明 |
|------|------|
| `input` | 起点 |
| `decision` | 抉择，可有多个分支 |
| `info` | 信息说明 |
| `output` | 结束点 |

## 开发

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview:pages   # 用相对路径预览，接近 Pages 环境
```

## 部署到 GitHub Pages

仓库已配置 GitHub Actions（`.github/workflows/deploy.yml`），推送到 `main` / `master` 后自动构建并发布。

1. 将本项目推到 GitHub 仓库
2. 打开 **Settings → Pages**
3. **Source** 选择 **GitHub Actions**
4. 推送代码（或手动 Run workflow）后，站点地址为：
   `https://<user>.github.io/<repo>/`

构建使用相对路径 `base: './'`，因此项目站（`/repo/`）与用户站根路径均可访问。

## 文档格式

导出为 `.openpath.json`（`version: 1`），结构见 `src/core/types.ts` 中的 `FlowDocument`。
