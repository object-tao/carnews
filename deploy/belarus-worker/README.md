# 白俄罗斯电子等候区日报

站点使用独立的 Cloudflare Worker。生产环境关闭 workers.dev、预览链接及所有 HTTP 入口。每五分钟向本站签名请求任务，只有领到任务才访问来源。采集依赖运营方开放页面或授权接口。

- Django 后台「欧洲入境口岸 → 白俄排队 · 采集设置」可调整明斯克时间、启停、设置自动发布及申请一次采集。默认 00:05（北京 05:05），失败后 00:15、00:35 再试。Cron 调度可能延迟。跨日即停止补采。
- 首次部署需执行 Django 迁移。用生产环境私密终端将 Django 的 `europe_borders.zone_service.worker_key()` 返回值通过管道写入名为 `RELAY` 的 Worker Secret。不得发送 Django SECRET_KEY。站点密钥轮换后同步更新 RELAY。
- 在本目录用 `npm ci` 安装，`node --test queue.test.mjs` 测试。使用已授权的 Wrangler 在此目录执行 `wrangler deploy`。浏览器绑定名为 BROWSER。密钥通过 Wrangler secret 或 Cloudflare 控制台配置，禁止提交密钥。
- 默认读取 https://mon.declarant.by/zone 的公开表格。只有取得运营方合法分配的接口令牌后，才在 Cloudflare 控制台设置可选 Secret `QUEUE_API_TOKEN`。适配器读取 https://belarusborder.by/info/checkpoint 的 result 列表，按 name 取 countTruck。首次接入或上游字段变化时，先关闭自动发布，核对七个口岸对应关系与货车列。读取时间为采集时间。
- 入口为 /news/border-updates/europe/queue/ 。运行记录、采集设置内最近轮询和每日报告可分别检查回传、调度、发布情况。验证页、网络异常、缺行与无数字都不生成日报。核录时按实际读取的明斯克时间和全部七个数字填写，不能用历史数据替代本日结果。
- 每日只允许一份快照，撤稿后原记录仍保留。近七天均值与较前日变化在报告生成时计算，缺日不补零。没有公开日报时页面不进入站点地图。原边防通报独立运行。
