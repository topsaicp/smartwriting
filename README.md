# 慧策学伴 ScholarFlow 3.2.1

在线入口：https://topsaicp.github.io/smartwriting/

## 工作台直达页

https://topsaicp.github.io/smartwriting/workspace.html

无需账号即可检查课程、资料、写作和学情内容。使用示例数据，独立保存预览操作，不读取旧版或正式账号记录，也不调用受保护的账号接口。正式登录页面仍为 index.html；后台托管 workspace.html 时仍要求登录。

## 本次更新

正式登录与注册页面；注册字段为姓名、邮箱、密码及确认密码。按当前要求关闭邮件验证，注册成功后可登录。密码使用 scrypt 哈希，Cookie 会话使用 HttpOnly，生产环境使用 Secure；注册用户默认学生权限。保留后续邮件验证与密码找回接口。

删除本机学习空间入口和顶栏浏览器保存提示，正式账号工作台要求登录；公开工作台仅供检查示例内容。不生成虚假账号、成功提示或管理员身份。

## 部署状态

GitHub Pages 只发布静态页面，不能运行 Node.js 和账号数据库。未配置账号服务时，页面明确提示无法提交登录与注册。真实后端已经实现并通过本机测试，公网注册仍需部署后端。

宝塔部署步骤见 [简单注册部署](deploy/SIMPLE-REGISTRATION.md)；完整配置见 [服务器部署](deploy/README.md)。代码按独立域名根路径部署。服务器使用同一套 dist 页面，不需要第三方 Cookie。GitHub 仓库变量 ACCOUNT_APP_URL 可配置已部署账号网站的 HTTPS 地址，让 GitHub 页面提供入口链接。

## 保留的工作台

课程创建、编辑、复制结构、归档和恢复；PDF、DOCX、PPTX、TXT、Markdown 解析；资料关联、阅读笔记、卡片、题库练习、作业提交和教师反馈；原有英文草稿、文献与引用、三门示例课程、学情图表；TXT 学情报告以及 DOCX/TXT 文稿导出。

课程与解析文字按账号隔离。上传原文件目前保留在上传设备，跨设备可访问解析文字。个人与机构权限、席位、功能授权、使用额度继续保留。AI 和真实支付尚未开通，不生成预设答案或收费订单。

## 运行

Node.js 24：

```sh
npm ci
npm test
npm run build
cp .env.example .env
# 在服务器本地编辑 APP_ORIGIN 和数据路径
npm start
```

.env.example 已设置 REGISTRATION=open、EMAIL_VERIFICATION=optional；无默认账号、默认密码或默认管理员。不要提交 .env、数据库、运行日志或密钥。

## 验证

31 项自动化测试通过，涵盖无需 SMTP 的注册登录、重复注册、密码哈希、角色约束、退出失效、账号隔离、机构授权及原有写作、课程、资料解析、TXT 报告功能。浏览器已验证简单注册后登录并创建课程。GitHub 发布成功只代表前端已发布，不代表公网后台已经上线。
