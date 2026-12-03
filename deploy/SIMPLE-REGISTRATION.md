# 3.2 简单注册部署

本版注册字段为姓名、邮箱、密码、确认密码。无需发送验证邮件，注册成功后可以登录。邮箱保留，但系统不会将未经验证的邮箱标记为已验证。新用户默认学生权限，管理员只能由服务器操作员授权。

## GitHub 与服务器分工

- GitHub Pages 显示正式登录、注册页面，未连接后台时会提示无法提交；没有本机空间入口，也不会创建虚假账号。
- Node.js 后端保存账号、密码哈希、会话、课程和学习记录。同一后端也提供网站页面，无需另配跨域 Cookie。
- 部署后，可在 GitHub 仓库 Settings → Secrets and variables → Actions → Variables 中设置 `ACCOUNT_APP_URL` 为后台网站的 HTTPS 地址，再运行 Pages 工作流。GitHub 入口会提供“前往账号服务”链接。该值只是公开网址，不含密钥。
- 服务器尚未部署时，仅发布 GitHub 页面不能实现真实注册。

## 宝塔启动步骤

1. 使用独立子域名，申请 HTTPS。不要覆盖门户、慧策智写或 SmartCourse 的现有 Nginx 配置。
2. 将压缩包中的源码解压到 `/www/server/scholarflow`，安装 Node.js 24。源码目录不要作为公开静态根目录。
3. 在项目目录运行 `npm ci`、`npm test`、`npm run build`，将 `.env.example` 复制为 `.env`。
4. 修改 `.env` 的 `APP_ORIGIN` 为实际 HTTPS 域名，确认数据库目录可写。保持以下设置，SMTP 可留空：

```dotenv
REGISTRATION=open
EMAIL_VERIFICATION=optional
```

5. 先运行 `npm start` 验证，再使用宝塔 Node 项目管理或同目录的 systemd 示例保持进程运行。按 `nginx.conf.example` 将专用站点转发至 `127.0.0.1:4187`。

数据库会在配置目录自动创建。不要将数据库、`.env` 或账号备份放入 GitHub 或可公开下载的目录。

## 验收

注册一个账号并登录，创建课程后退出；重新登录确认课程仍然存在。再注册另一个账号，确认无法看到前一个账号的私人课程。未登录直接访问 `/api/learning` 应返回 401。

暂未配置邮件时，找回密码页面说明需联系管理员，不显示“邮件已发送”。未来恢复邮件验证时，将 `EMAIL_VERIFICATION` 改为 `required` 并配置 SMTP；此前未验证的账号需要完成邮箱验证才能继续登录。

新注册账号没有管理员权限。服务器操作员可以运行 `npm run admin -- promote 实际注册邮箱` 授权管理员；此命令读取 `.env` 中的当前验证策略。不要把管理员授权做成用户自行选择的注册字段。

现有上传功能保存解析文字到账号数据库，原文件仍缓存于上传设备；完整原文件的服务器对象存储不在本次账号改动范围内。
