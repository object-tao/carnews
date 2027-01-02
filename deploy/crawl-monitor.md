# 搜索与 AI 抓取监测

超级管理员从「站点监测」进入 [搜索与 AI 抓取监测](https://truck.diwuzhou.cn/admin/searchops/traffic/monitor/)。原来的抓取汇总继续由独立的 traffic 任务维护。两者计算范围不同，监测页还包含静态资源、导引文件和隐藏的内部路径。

## 数据范围

- 采集端只读取本站 Nginx 访问日志及数字轮转文件，支持 gzip。按日志首个完整行的摘要和解压后偏移量续读，适用于本站重命名后压缩的日志轮转方式。不支持原地重写历史文件。
- 每次处理和游标提交在同一个事务中完成。只保留已识别的平台标识、时间、方法、状态码、脱敏路径、来源类型、网段和核验结果。不写入完整 IP、查询串、原始 UA、Cookie 或完整来源地址。
- 按北京时间统计。网页和独立路径排除 AI 来源请求、内部路径、静态资源与抓取导引。独立成功路径只统计 2xx。核验反映处理当时的证据，无法追溯历史归属。核验规则缺失、网络失败或本轮 DNS 数量达到上限时显示「仅声明身份」。
- 来源和标识都可能被伪造。访问记录只能说明服务器收到请求。收录与实际引用需要另行核查。

## 采集服务

在 ECS 上以管理员身份从已审核的发布目录安装。首次部署创建无登录权限的独立账号，应用组只有读取权限。不要授权 Web 账号直接访问 Nginx 日志。

~~~sh
useradd --system --user-group --no-create-home --shell /usr/sbin/nologin --home-dir /var/lib/kunteng-truck-crawl kunteng-crawl
install -d -o kunteng-crawl -g kunteng-web -m 2750 /var/lib/kunteng-truck-crawl
install -o root -g root -m 0644 searchops/crawl_log.py /usr/local/lib/kunteng-truck-crawl.py
install -o root -g root -m 0644 deploy/kunteng-truck-crawl.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now kunteng-truck-crawl.timer
systemctl start kunteng-truck-crawl.service
~~~

常规网站发布更新后台展示。若更新独立采集器或服务单元，需分别重新安装已审核的对应文件并重启定时器。服务打开指定文件后立即降权，约每五分钟运行一次。检查同步状态可用以下命令。

~~~sh
systemctl list-timers kunteng-truck-crawl.timer
journalctl -u kunteng-truck-crawl.service -n 20 --no-pager
runuser -u kunteng-web -- test -r /var/lib/kunteng-truck-crawl/monitor.sqlite3
~~~

暂停监测可执行 `systemctl disable --now kunteng-truck-crawl.timer`，已保存记录仍可读取。监测库独立于业务数据库，保留记录以供历史比较。
