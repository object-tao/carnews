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

## 需要站长平台授权后开展的运营工作

本次未获得本站 Google Search Console、百度搜索资源平台或 Bing Webmaster Tools 的授权，未声称已向这些平台提交或验证收录。应在各平台使用 `truck.diwuzhou.cn` 对应属性提交 `https://truck.diwuzhou.cn/sitemap.xml`，抽检页面抓取版本和规范网址选择。

未配置百度收录Token或IndexNow密钥，不自动向平台提交地址。后续接入应保留回执、去重和重试，区分提交成功与实际收录。Google沿用Sitemap及URL Inspection，不使用针对其他内容类型的专用索引接口。

爬虫日志分析需按平台官方IP或正反向DNS核验身份，区分搜索抓取、训练抓取、AI来源访客及实际答案引用。当前没有新增宣称已核验的爬虫访问统计。每周用同一时间窗口比较有效索引、非品牌曝光、点击和有效询盘；人工AI问题样本需保留平台、日期、实际引用网址和数据时效。

参考：[Google生成式搜索优化](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)、[Google分页规则](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading)、[OpenAI爬虫用途](https://developers.openai.com/api/docs/bots)。
