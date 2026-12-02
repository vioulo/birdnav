# Changelog

## Unreleased

### Changed
- 暗色主题调整为墨绿色背景、暖琥珀强调色与薄荷边界，提升层次和可读性。
- 同步更新 V1 页面独立的暗色主题变量，避免 V1 仍沿用旧的深蓝紫配色。
- 首页站点条目改为双入口：名称/图标进入详情页，右侧箭头直达站点；移除条目内的分类圆点与分隔线，条目高度收至 32px，网格最小列宽为 180px，直达区域使用 18px 图标，hover 与键盘聚焦时整条呈现统一淡色背景。
- `site.click_behavior` 现在只影响推广流与 V1，首页固定为「详情 + 直达」两个入口。

## v0.5.2 - 2026-06-04

### Fixed
- 更新 admin panel backdrop-filter 样式
- 修复 apply modal 挤压问题

## v0.5.0 - 2026-06-03

### Added
- 后台侧边栏导航添加 lucide-react 图标，提升菜单项可辨识度。
- 新增后台页面骨架屏（Skeleton Loading），站点管理、分类管理、操作日志、基础配置页面在数据加载时展示结构化占位动画，页头保持可见。
- 新建 / 编辑 / 批量导入站点时自动抓取目标网站的 meta description 填充简介，手动填写优先。
- 前台所有外部站点链接自动追加 `utm_source` 参数，值动态取自当前域名，便于目标站点追踪流量来源。
- 新增 `SubmitButton` 客户端组件，表单提交时自动显示 loading spinner 并禁用按钮。

### Changed
- 后台弹窗（新建 / 编辑 / 批量导入）添加玻璃拟态效果，优化表单与模态框样式。
- 后台管理面板整体 CSS 优化，改进侧边栏、内容区、分页、表格的视觉层次。
- 站点详情页描述区域样式调整。
- 更新 favicon，体积大幅缩小（25KB → 1.6KB）。

## v0.4.1 - 2026-06-02

### Changed
- 取消站点 icon 本地缓存能力，改为直接存储远程 icon 链接；不再依赖 `public/uploads/icons` 目录。
- Docker 移除 `birdnav-icons` 持久化卷，避免部署时维护本地 icon 文件存储。
- 前台 icon 加载失败时回退为站点名称首字母。
- 现在 `bun run icons:migrate` 脚本，可将已有站点的本地 icon 路径或缺失 icon 批量迁移为可访问的远程 icon 链接。
- 更新前台 feature 块的 hover 样式

### Fixed
- 改善部分站点无法获取真实 icon 的情况，增加多级抓取与本地保存兜底。

## v0.4.0 - 2026-06-02

### Added
- 新增站点 icon 本地缓存能力，自动将抓取到的图标保存到 `public/uploads/icons`，前台优先读取站内路径。
- Docker 新增 `birdnav-icons` 持久化卷，用于保存本地图标资源。
- 新增 `bun run icons:migrate` 脚本，可将已有站点的外链 icon 批量迁移为本地图标。
- 新增 `RUN_ICON_MIGRATION` 启动开关，可在容器启动时按需自动执行 icon 迁移。

### Changed
- 后台 `sites`、`cats`、`options` 页面拆分为 `page + actions + schema + service` 结构，降低页面文件中的业务耦合。
- 站点 icon 抓取流程增强，支持 `apple-touch-icon`、`manifest icons`、`data/base64` icon，并移除 `og:image` 作为图标兜底来源。
- 更新首页 feature 块的间距和样式，调整 link-item 的布局

### Fixed
- 改善部分站点无法获取真实 icon 的情况，增加多级抓取与本地保存兜底。

## v0.3.0 - 2026-06-02

### Added
- 站点详情支持使用可编辑唯一 Slug 作为前台 URL，新建、申请收录和批量导入默认按主域名生成。
- 站点详情保留数字 ID 旧链接兼容跳转到 Slug 地址。

### Changed
- 新建、申请收录和批量导入站点的默认排序按全局最大排序值 +10 追加，便于后续手动插队。
- 首页链接列表改为固定尺寸 Grid 布局，长名称省略显示并适配移动端。
- 首页推广块装饰调整为右下角米字射线效果。
- 首页 link item 的筛选方块加大，移动端 Footer 友情链接显示在版权信息上方。

### Fixed
- 修复 link item 名称区域高度过低导致文字被压缩的问题。

## v0.2.0 - 2026-06-01

### Added
- 后台站点列表支持分类、推广状态、发布状态筛选。
- 前台支持配置展示分页大小和推广数量。
- 前台链接列表支持加载更多。

### Changed
- 全站表单和按钮改为更紧凑的布局。
- 后台分页默认调整为每页 20 条。

### Fixed
- Seed 不再覆盖已有站点配置。
- 申请收录分类下拉显示全部分类。
