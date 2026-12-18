# 整车报价导入与发布

## 每期操作

1. 登录[上传报价](https://truck.diwuzhou.cn/admin/market/)，上传供应商原表或粘贴从 Excel、WPS 复制的单元格。也可以下载页面上的空白模板。支持单个 XLSX、CSV、TSV、TXT 文件，最大 5 MB。
2. 保留两行表头，按序号、目的地、国家开始，每个车型下依次填写司机运费、转关、税点、总计。保留运费和总计两项有效数值。公式须先在表格软件重新计算并保存。使用一份报价、一个工作表。新车型或新国家需先扩展映射和海报素材。
3. 在页面指定报价日期，或在表内、工作表名、文件名中使用完整日期，如 `报价-2026-12-18.xlsx`。发布日期默认等于报价日期，未来日期按北京时间到日处理。关闭自动发布可以先看稿。
4. 提交后可关闭浏览器。在[运价记录](https://truck.diwuzhou.cn/admin/market/records/)查看逐项对比、排除原因、文章及审核结果。发布后从文章页按需生成单张海报或下载压缩包。

## 价格和审核

- 默认中国霍尔果斯起运，美元每车，含运费和境外转关费。只对有效总价上浮一次，默认 5%，四舍五入到分。[发布规则](https://truck.diwuzhou.cn/admin/market/settings/)只影响后续提交。
- 缺失运费、无效总价或残留值会被排除。新城市、缺少常用车型、同日改价、与上一期相比涨跌超过默认 30% 等需要审核。相同日期、口径、价格和未被编辑的正文自动跳过。确认同日更正会更新原网址。过期预览需重新校验。
- 后台会保存公开价格供[查询](https://truck.diwuzhou.cn/admin/market/prices/)和[趋势分析](https://truck.diwuzhou.cn/admin/market/trend/)。首次部署从已有文章回填，保留原始文章与 FAQ。新稿在发布时同步关联的运价问答。补录历史数据时保留较新问答。
- 原文件加密保存在数据库中。备份时保管站点密钥，轮换密钥时保留旧密钥以便解密。仅授权人员可以下载原表。上传、审核发布、查看所有任务、下载原表、查看价格和更改规则分别使用 market 下的 add_batch、publish_rates、view_batch、download_source、view_price 和 change_rules 权限。

## 可选接入

- 在[AI 与飞书](https://truck.diwuzhou.cn/admin/faq_ai/configuration/)填写方舟 API Key 和模型并启用。豆包根据对外信息选取行情要点和问答，金额由系统计算。未启用时使用规则稿。已启用但调用异常时需人工审核。运价与单条 FAQ 共用每日调用额度。
- 飞书企业自建应用启用机器人，订阅 im.message.receive_v1，开通读取单聊消息、获取消息资源和发送消息权限。回调沿用 `https://truck.diwuzhou.cn/integrations/feishu/faq/`，在后台填写应用 ID、App Secret、Verification Token 与 Encrypt Key。发布应用版本，并在[飞书用户绑定](https://truck.diwuzhou.cn/admin/faq_ai/feishumember/)绑定具备运价权限的账号。通过私聊向机器人发送带日期的文件，结果卡片仅发给提交人。群聊文件不处理。
- 任务由服务器的 kunteng-truck-faq-ai.service 持续执行。部署时运行迁移并执行 `python manage.py backfill_market`，重复执行仅补充尚未归档的已发布历史报价。
