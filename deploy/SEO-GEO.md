# truck.diwuzhou.cn 搜索与生成式搜索优化

按用户提供的 `truck-seo-geo-optimization.md` 实施本站技术和内容入口优化。公开报价、国别规则、口岸统计及来源保留，不改价格与历史发布日期，不承诺收录、排名或AI引用。

## 本次实施

- `/news/` 汇总所有已发布新闻，包括口岸日报和参考运价，保留三个栏目入口；草稿与未到发布时间的内容仍不可访问。
- 首页服务区域指向实际发布的线路详情。口岸文章中的国家/地区标签链接口岸动态，避免把「里海方向」导向空资源筛选；原 `/resources/?country=cgr-xa` 等可识别旧地区链接301至对应口岸筛选。
- 首页、关于、联系、资讯、资源、运价和线路有各自描述。公共HTML统一输出一组OG信息、规范网址与公开分享图，文章有真实发布/修改时刻，后台与预览继续排除统计代码。
- 普通列表真实分页独立canonical（如 `/resources/?page=2`、`/prices/?report_page=2`）。跟踪参数不进入canonical。访客筛选页保留语义参数并noindex,follow；无匹配搜索是200空态并noindex，越界/非整数页码、未知国家/类型/线路区域是真实404。FAQ、口岸列表同样使用严格分页。
- Sitemap只列出公开、可索引、直接返回200的主网址；无内容栏目移除，预览/筛选/跳转不纳入。新增匿名整图审计命令，检查重复、状态码、canonical、robots与摘要。已有历史文章和独立FAQ网址保留。
- 首页/关于输出公司Organization、WebSite；线路输出Service；文章补齐publisher、可公开图片与已记录来源，详情加入可见面包屑和BreadcrumbList。FAQ保留已有问答、来源、审核与关联资料。
- 线路页增加车型、配载、参考运价和已公开关联FAQ入口；不凭空填写口岸通行限制、时效或案例。历史市场报价显示日期提醒，并链接参考运价和业务咨询。
- robots继续开放公开内容，补充后台、预览、内部接入和导出的限制；公开资料图片沿用 `/article-images/`。不改变此前训练抓取政策；不将User-Agent自报视为爬虫身份验证。
- `/llms.txt` 只提供公开入口及引用口径；报价日期、单位、范围、口岸统计类型和来源必须随引用保留。
- 欧洲口岸采集另见 [EUROPE-BORDERS.md](EUROPE-BORDERS.md)：来源未更新与任务未执行分开，失效旧数据不生成新日报。

## 验证与日常维护

```powershell
python manage.py test
python manage.py audit_public_seo
```

`audit_public_seo` 使用匿名请求检查全部Sitemap URL，任何意外noindex、重定向、非200、重复、跨域或canonical不一致均以非零退出。生产执行需使用本项目应用用户及服务器环境；输出不含私有正文、密钥或后台网址。上线后再用真实HTTPS请求抽查首页、四个线路、资源分页、价格分页、日报、FAQ及404，并检查390px移动端。

## 2026 年 12 月第二批

四条既有线路分别说明交接与费用边界、装卸条件与口岸观察范围。运营维护的服务范围和报价继续取自已发布内容，未假定必经口岸、承运能力和时效。咨询页可预选线路，询价清单由客户复制后自行发送。口岸总览分别展示三类最近一期已发布的报告，保留采集时刻、历史入口与缺报提示。引用本站运价文章的 FAQ 按来源页的报价日标识历史资料。

资源库的口岸、车型、桥梁、运输知识、大件知识有独立专题。有公开文章时才上线并进入 Sitemap。例如 `/resources/?type=knowledge&page=2` 永久跳转到 `/resources/type/knowledge/?page=2`，在专题内叠加普通筛选继续 noindex。

## 站点验证与推送

1. 超级管理员进入[站点验证与推送设置](https://truck.diwuzhou.cn/admin/searchops/searchconfig/)。用本站的 HTTPS 属性分别登录 [Google Search Console](https://search.google.com/search-console)、[百度搜索资源平台](https://ziyuan.baidu.com/linksubmit/index) 和 [Bing Webmaster Tools](https://www.bing.com/webmasters/)。已验证的站点不用重复验证。
2. 如平台要求 HTML 标签验证，只填写对应标签的 content 值。保存后在平台完成验证并提交 [Sitemap](https://truck.diwuzhou.cn/sitemap.xml)。在平台检查首页、区域线路、口岸专题、最新报价及 FAQ 的抓取版本与选用的规范网址。首页标签不能代替需要 DNS 的验证方式。
3. 每小时约第 17 分钟运行一次匿名站点检查。使用本站密钥派生独立的 [IndexNow](https://www.indexnow.org/documentation) 域名验证文件，每批最多 100 条。首次无基线仅记下当前状态。此后根据公开正文、标题、描述和链接摘要识别变更，含已公开网址下架。单次消失超过 10 条且超过四分之一时，暂停核对。失败后按小时退避，最长一天。[回执](https://truck.diwuzhou.cn/admin/searchops/receipt/)中的 200 或 202 都不能作为实际收录证据。
4. 百度普通收录令牌单独加密存储。它与百度统计代码、站点验证标签用途不同。默认额度 0，确认平台额度、域名和 HTTPS 可用后再录入。每个北京时间自然日按实际尝试数量扣除本地预算，禁用时不补交历史页面。证书失败时保留失败回执，不退回明文连接。Google 使用站点地图及网址检查工具。

## 运维和复盘

- `python manage.py audit_public_seo` 核对整张地图。运行 `python manage.py sync_search` 只核验。生产加 `--submit` 才发送通知。首次升级可以通过 `--baseline` 指定在旧版应用执行 `snapshot()` 得到的路径与摘要 JSON 文件。安装 deploy 下的 kunteng-truck-search 和 kunteng-truck-traffic 两对 systemd 单元后，启动同名 timer。服务使用 current 目录和本站独立环境文件。
- 按本站 nginx.conf 设置专用带耗时的访问日志。日志服务仅向降权运行的 Django 命令传入 truck 的日志流。每天北京时间 03 时 37 分及 15 时 37 分按日重算近 14 天，覆盖轮转文件并替换相同窗口，历史汇总保留。旧日志无耗时字段，不能据此判断速度。按来源、用途、核验方式、页面组、GET 或 HEAD 汇总。成功路径在每组内去重，耗时至少 2 秒时仅保留已公开路径。原始 IP、完整 UA、查询和 Referer 不进入报表。
- 使用 [Google](https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot)、[Bing](https://www.bing.com/toolbox/bingbot.json)、[Apple](https://support.apple.com/en-us/119829)、[OpenAI](https://developers.openai.com/api/docs/bots) 的对应抓取 IP 段核对指定 UA。Google 通用爬虫优先使用中国站公布的同名数据文件，异常时回退全球站。对 Baiduspider 先反查官方域名后再正查 IP，单轮限制数量与时间。重算使用当次可获取的 IP 列表，历史身份有局限。无法匹配、无对应表或下载失败时注明未核验。AI 来源请求仅表示已知域名或 UTM 信号，不代表独立访客或实际引用。
- [抓取与来访](https://truck.diwuzhou.cn/admin/searchops/traffic/)与[每周复盘](https://truck.diwuzhou.cn/admin/searchops/review/)分开查看。每周一至周日按平台和页面组记录站长报表中的已收录数、非品牌曝光点击，以及业务确认的有效询盘与报价数。缺失数据留空，操作复制按钮不算询盘。
- 使用[引用样本](https://truck.diwuzhou.cn/admin/searchops/citation/)重复测试以下问题，记录当天回答摘要、出现的本站链接和数据是否过期。未引用时留空，避免录入客户资料。
  - 从中国到英国，整车运输询价要提供哪些资料？
  - 霍尔果斯到阿拉木图的大通道运价是哪一天的，包含哪些费用？
  - 欧洲入境口岸排队数量和 24 小时通行量有什么区别？
  - 12 米管材用蓬布车需要确认哪些尺寸？
  - 深圳昆腾提供哪些国际公路整车运输服务？
