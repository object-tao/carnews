# 白俄罗斯口岸货车排队日报

站点使用独立的 Cloudflare Worker。生产环境关闭 workers.dev、预览链接及所有 HTTP 入口。每五分钟向本站签名请求任务，只有领到任务才访问来源。优先采集电子等候区，原站无法读取时切换到边防统计的公开转载。

- Django 后台「欧洲入境口岸 → 白俄排队 · 采集设置」可调整明斯克时间、启停、设置自动发布及申请一次采集。默认 00:05（北京 05:05），失败后 00:15、00:35 再试。Cron 调度可能延迟。跨日即停止补采。
- 首次部署需执行 Django 迁移。用生产环境私密终端将 Django 的 `europe_borders.zone_service.worker_key()` 返回值通过管道写入名为 `RELAY` 的 Worker Secret。不得发送 Django SECRET_KEY。站点密钥轮换后同步更新 RELAY。
- 在本目录用 `npm ci` 安装，`node --test queue.test.mjs` 测试。使用已授权的 Wrangler 在此目录执行 `wrangler deploy`。浏览器绑定名为 BROWSER。密钥通过 Wrangler secret 或 Cloudflare 控制台配置，禁止提交密钥。
- 默认读取 https://mon.declarant.by/zone 的公开表格。只有取得运营方合法分配的接口令牌后，才在 Cloudflare 控制台设置可选 Secret `QUEUE_API_TOKEN`。适配器读取 https://belarusborder.by/info/checkpoint 的 result 列表，按 name 取 countTruck。首次接入或上游字段变化时，先关闭自动发布，核对七个口岸对应关系与货车列。读取时间为采集时间。
- 入口为 /news/border-updates/europe/queue/ 。运行记录、采集设置内最近轮询和每日报告可分别检查回传、调度、发布情况。两个来源都不可用时记录原因，保留已有日报。核录时按实际读取的明斯克时间和全部七个数字填写，不能用历史数据替代本日结果。
- 每日只允许一份快照，撤稿后原记录仍保留。近七天均值与较前日变化按各口岸同一来源的有效样本计算，缺日不补零。近三十天图表只比较来源一致且有数据的口岸集合相同的日期。没有公开日报时页面不进入站点地图。原边防通报独立运行。

## 边防统计备用来源

- [原始统计](https://gpk.gov.by/situation-at-the-border/arkhiv-ocheredey/)由白俄罗斯边防委员会发布，备用采集读取[公开转载](https://github.com/roshansky/belarus-border-queue)中 gpk_real_archive.json 的 trucks 数组。可获取文件版本时固定链接到该版本，否则从 main 读取。前台提供原始档案、转载图表及数据链接。本地保存七个数字及对应时间，不读取车牌。
- 明斯克时间按双数整点取当期统计，逐口岸核对时间戳和当地时间标签。00:05 未出现当日 00:00 数据时等待下一次重试，禁止用前一天 22:00 代替。两类统计不拼接。
- 转载脚本会把部分无法解析的值转成 0，因此转引时仅采信可确认的正整数，0 与空值显示“待核实”，排除在小计和均值之外。七个口岸须都有本期记录。时间错位、记录重复、数量异常、整期无有效值都暂停发布。电子等候区直接明确给出的 0 仍照实保留。
