from datetime import time
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from .net import canonical
from .parsing import BLOCK_TERMS


TOPICS = ['口岸运行','海关政策','运输法规','大件运输','线路动态','运价行情','道路及天气','行业动态','地缘及贸易']
GRADES = [('A','A · 官方'),('B','B · 行业组织'),('C','C · 专业媒体'),('D','D · 选题线索')]


def valid_link(url):
    try:
        canonical(url)
    except ValueError as exc:
        raise ValidationError('请填写有效的公网 HTTPS 地址') from exc


class Region(models.Model):
    slug = models.SlugField('区域代码',unique=True,max_length=32)
    name = models.CharField('运输区域',unique=True,max_length=45)

    class Meta:
        verbose_name = verbose_name_plural = '运输区域'

    def __str__(self):
        return self.name


class Source(models.Model):
    name = models.CharField('来源名称',unique=True,max_length=100)
    url = models.URLField('新闻列表或 RSS 地址',unique=True,max_length=1000,validators=[valid_link])
    grade = models.CharField('来源等级',choices=GRADES,default='C',max_length=1)
    region = models.ForeignKey(Region,on_delete=models.PROTECT,verbose_name='默认区域')
    enabled = models.BooleanField('采集',default=False)
    trusted = models.BooleanField('允许自动发布',default=False,help_text='仅对已核实的 A / B 级来源生效。')
    checked = models.DateTimeField('最近检查',null=True,editable=False)
    message = models.CharField('采集情况',max_length=250,blank=True,editable=False)
    failures = models.PositiveIntegerField('连续失败',default=0,editable=False)
    retry_at = models.DateTimeField(null=True,editable=False)

    class Meta:
        verbose_name = verbose_name_plural = '新闻来源'
        ordering = ['region','grade','name']

    def __str__(self):
        return self.name

    def clean(self):
        valid_link(self.url)
        self.url = canonical(self.url)
        if self.trusted and self.grade not in 'AB':
            raise ValidationError('仅已核实的官方及行业组织来源可开启自动发布。')


class Glossary(models.Model):
    term = models.CharField('原文或常见误译',max_length=90,unique=True)
    translation = models.CharField('规范中文名',max_length=90)

    class Meta:
        verbose_name = verbose_name_plural = '专业翻译词库'

    def __str__(self):
        return self.term


class Settings(models.Model):
    enabled = models.BooleanField('启用定时采集',default=True)
    interval = models.PositiveSmallIntegerField('采集间隔（小时）',default=2,validators=[MinValueValidator(1),MaxValueValidator(24)])
    lookback = models.PositiveSmallIntegerField('回看天数',default=30,validators=[MinValueValidator(1),MaxValueValidator(60)])
    auto = models.BooleanField('可信普通新闻自动发布',default=True)
    daily = models.PositiveSmallIntegerField('每日自动发布上限',default=8,validators=[MaxValueValidator(50)])
    include = models.TextField('补充关键词',blank=True,help_text='每行一个词或短语，补充内置多语言运输关键词。')
    exclude = models.TextField('排除词',blank=True,default=BLOCK_TERMS.replace(' ','\n'))
    model = models.CharField('豆包模型或接入点 ID',max_length=150,blank=True,help_text='留空沿用“接口与生成设置”。')
    instructions = models.TextField('AI 编辑偏好',max_length=1000,blank=True)
    image_model = models.CharField('方舟图片模型或接入点 ID',max_length=150,blank=True,
        help_text='选填。无匹配图库素材时用此模型生成带标识的卡车运输示意图，留空仅用站内图库。')
    image_fee = models.DecimalField('每张图预估费用（元）',max_digits=9,decimal_places=4,default=0,validators=[MinValueValidator(0)])
    image_limit = models.PositiveSmallIntegerField('每日最多生成配图',default=8,validators=[MaxValueValidator(30)])
    calls = models.PositiveSmallIntegerField('每日豆包调用上限',default=36,validators=[MaxValueValidator(300)])
    tokens = models.PositiveIntegerField('每日 Token 上限',default=300000)
    unit_in = models.DecimalField('输入单价（元/百万 Token）',max_digits=10,decimal_places=4,default=0,validators=[MinValueValidator(0)])
    unit_out = models.DecimalField('输出单价（元/百万 Token）',max_digits=10,decimal_places=4,default=0,validators=[MinValueValidator(0)])
    budget = models.DecimalField('每日预估费用上限（元）',max_digits=10,decimal_places=2,default=0,validators=[MinValueValidator(0)],
        help_text='按填写的单价预留，0 表示仅限制次数和 Token。实际费用以供应商账单为准。')
    chat = models.CharField('飞书日报接收群 chat_id',max_length=100,blank=True,help_text='指定已授权机器人所在群。留空不发送。')
    digest_time = models.TimeField('飞书汇总时间（北京）',default=time(21))
    last_scan = models.DateTimeField('上轮开始',null=True,editable=False)
    heartbeat = models.DateTimeField('最近轮询',null=True,editable=False)
    requested = models.BooleanField('下次轮询立即采集',default=False)

    def clean(self):
        if self.budget and not (self.unit_in and self.unit_out):
            raise ValidationError('设置金额上限时请填写输入及输出单价。')
        if self.image_model and not self.image_fee:
            raise ValidationError('启用生图时请填写每张图的预估价格。')
        if self.chat and not self.chat.startswith('oc_'):
            raise ValidationError('请填写以 oc_ 开头的飞书群 chat_id。')

    def save(self,*args,**kwargs):
        self.pk=1
        super().save(*args,**kwargs)

    def __str__(self):
        return '定时任务、过滤规则、豆包与飞书'

    class Meta:
        verbose_name = verbose_name_plural = '采编设置'


class Item(models.Model):
    body_format='markdown'
    STATES = [('fetch','待读取'),('queue','等待 AI'),('processing','加工中'),('review','待审核'),('live','已发布'),
              ('hold','已撤稿'),('skip','已过滤'),('duplicate','相似事件'),('failed','失败')]
    source = models.ForeignKey(Source,null=True,blank=True,on_delete=models.PROTECT,verbose_name='新闻来源')
    url = models.URLField('原文网址',max_length=1000,blank=True,validators=[valid_link])
    raw_title = models.CharField('原文标题',max_length=300,blank=True)
    raw = models.TextField('原文摘录',max_length=16000,blank=True)
    posted = models.DateField('原始发布日期',blank=True,null=True)
    region = models.ForeignKey(Region,on_delete=models.PROTECT,verbose_name='主要区域')
    manual = models.BooleanField(default=False,editable=False)
    key = models.CharField(max_length=64,unique=True,editable=False)
    content_hash = models.CharField(max_length=64,db_index=True,blank=True,editable=False)
    status = models.CharField('状态',max_length=20,choices=STATES,default='fetch',db_index=True,editable=False)
    note = models.TextField('核对提示',blank=True,editable=False)
    created = models.DateTimeField('入库时间',default=timezone.now,editable=False)
    changed = models.DateTimeField('最后更新',auto_now=True)
    topic = models.CharField('主题',max_length=30,choices=[(s,s) for s in TOPICS],blank=True)
    headline = models.CharField('中文标题',max_length=180,blank=True)
    summary = models.CharField('核心摘要',max_length=300,blank=True)
    body = models.TextField('编辑正文（Markdown）',blank=True)
    seo = models.CharField('SEO 标题',max_length=180,blank=True)
    keywords = models.CharField('关键词',max_length=500,blank=True)
    countries = models.ManyToManyField('web.Country',blank=True,verbose_name='相关国家')
    evidence = models.TextField('关键证据与复核结果',blank=True,editable=False)
    event = models.CharField(max_length=180,blank=True,editable=False)
    article = models.OneToOneField('web.Article',null=True,blank=True,on_delete=models.PROTECT,related_name='story',editable=False)
    automatic = models.BooleanField(default=False,editable=False)
    attempts = models.PositiveSmallIntegerField(default=0,editable=False)
    retry_at = models.DateTimeField(null=True,editable=False)

    def __str__(self):
        return (self.headline or self.translated_title or self.raw_title or self.url or self.raw)[:100]

    @property
    def translated_title(self):
        return getattr(getattr(self,'translation',None),'title','')

    @property
    def source_title(self):
        from .language import needs_translation
        if not needs_translation(self.raw_title):
            return self.raw_title
        return self.translated_title or '外文原文'

    @property
    def has_draft(self):
        return bool(self.headline and self.body and self.summary)

    @property
    def translation_label(self):
        from .language import needs_translation
        copy=getattr(self,'translation',None)
        if copy and copy.complete:
            return '已翻译' if copy.title or copy.body else '中文原文'
        if not needs_translation(self.raw_title+'\n'+self.raw):
            return '中文原文'
        if copy and copy.failures>=3:
            return '翻译失败'
        return '翻译中' if copy and copy.offset else '待翻译'

    class Meta:
        verbose_name = verbose_name_plural = '原始新闻与稿件'
        ordering = ['-created','-pk']


class Translation(models.Model):
    """Private reading copy. Background updates must never overwrite an editor's draft."""
    item = models.OneToOneField(Item,on_delete=models.CASCADE,related_name='translation')
    title = models.CharField('原文标题中译',max_length=300,blank=True)
    body = models.TextField('原文摘录中译',blank=True)
    offset = models.PositiveIntegerField(default=0)
    complete = models.BooleanField(default=False)
    failures = models.PositiveSmallIntegerField(default=0)
    retry_at = models.DateTimeField(null=True)


class Log(models.Model):
    created = models.DateTimeField('时间',default=timezone.now,db_index=True)
    action = models.CharField('任务',max_length=40)
    item = models.ForeignKey(Item,null=True,on_delete=models.SET_NULL,verbose_name='关联稿件')
    detail = models.CharField('处理情况',max_length=450,blank=True)
    model = models.CharField('模型',max_length=150,blank=True)
    tokens = models.PositiveIntegerField('Token',default=0)
    cost = models.DecimalField('预估费用（元）',max_digits=14,decimal_places=6,default=0)

    def __str__(self):
        return self.action

    class Meta:
        ordering = ['-pk']
        verbose_name = verbose_name_plural = '运行日志与用量'
