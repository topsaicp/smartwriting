# Cloudflare Pages + Access：受控内容检查站

该部署用于经授权人员检查工作台，包含示例课程、资料、写作和学情图表。Cloudflare Access 在页面和资源返回前验证访问身份；应用中的学生账号数据库、跨设备资料同步、AI 服务属于另一层功能，不会因为启用 Access 自动部署。

## Pages 构建配置

- 从 GitHub 导入现有 `topsaicp/smartwriting` 仓库，支持私有仓库。
- 生产分支：`main`。
- 框架预设：None。
- 构建命令：`npm run build:cloudflare`。
- 输出目录：`cloudflare-dist`。
- Node 版本：24（环境变量 `NODE_VERSION=24`）。

首页跳转至 `/workspace.html`，通过 Access 后即可检查工作台，无需再次填写尚未部署的应用账号。`_headers` 的 noindex 仅防止索引，绝不代替访问控制。

## Access 配置要求

1. 在 Pages 项目设置中启用 Access，先保护预览部署。
2. 在 Zero Trust → Access → Applications 中，为正式 `项目.pages.dev` 主机配置单独保护。默认的 `*.项目.pages.dev` 预览规则不覆盖正式域名。
3. 用户已确认任何邮箱验证后均可访问。启用 One-time PIN 身份提供方，应用仅选择此登录方式；建立 Allow 策略，Include → Login Methods → One-time PIN。不要使用 Bypass。此策略要求邮箱验证码验证，但不限制邮箱归属，不代表仅本人可访问。
4. 如果绑定自定义域名，还需要针对该域名配置应用。先完成域名和证书接入，再设置 Access，避免阻断证书验证。
5. 检查所有生产、分支、历史预览及自定义主机均受保护，不能只保护首页路径。

## 验收

- 无会话请求主页、`workspace.html`、`hub.js`、`sample-data.js` 时，不能直接取得受保护资源，应进入 Access 登录或被拒绝。
- 任意有效邮箱通过验证码认证后，工作台可访问，课程、阅读、写作及学情图表正常。
- 未提交或提交错误验证码时不能读取受保护内容；退出 Access 后重新访问需要认证。
- 用户已授权迁移：先验证 Cloudflare 正式和预览地址的保护，再停用旧 GitHub Pages，并将 GitHub 仓库改为私有。

## 当前边界

这份构建脚本不会创建 Cloudflare 账号、购买套餐、安装 GitHub App 或设置 Access 策略。未完成平台策略配置时，Pages 默认地址仍可能公开，不能将构建成功描述为私有部署成功。

官方依据：

- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/configuration/preview-deployments/
- https://developers.cloudflare.com/pages/platform/known-issues/#enable-access-on-your-pagesdev-domain
- https://developers.cloudflare.com/cloudflare-one/access-controls/policies/
- https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/
