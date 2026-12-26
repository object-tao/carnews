from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator, RegexValidator, URLValidator
from django.db import models, transaction
from django.urls import reverse
from django.utils import timezone

from .editions import snapshot


CHAPTERS = (
    ('height', '高度限制'), ('width', '宽度限制'), ('length', '长度与悬伸'),
    ('weight', '车货总重'), ('axle', '轴荷与轴组'), ('combination', '车型与组合'),
    ('permit', '大件运输许可'), ('escort', '护送与引导'), ('season', '季节与时段'),
    ('roads', '道路与桥涵'), ('penalty', '违规处理'), ('advice', '配载建议'), ('faq', '常见问题'),
)
EVIDENCE = (('law', '法规规定'), ('official', '官方指引'), ('advice', '业务经验'),
            ('pending', '待核实'), ('history', '历史版本'))


class Guide(models.Model):
    name = models.CharField('国家', max_length=60)
    english = models.CharField('英文名', max_length=80)
    code = models.CharField('国家两字码', max_length=2, unique=True, validators=[RegexValidator('^[A-Z]{2}$')])
    slug = models.SlugField('网址标识', unique=True, help_text='与站内国家标识保持一致，首次发布后固定。')
    position = models.PositiveIntegerField('排序', default=100)
    summary = models.TextField('阅读提示与搜索摘要', max_length=320)
    reviewed = models.DateField('资料核对日', default=timezone.localdate)
    note = models.CharField('本版更新说明', max_length=200)
    live = models.OneToOneField('Revision', on_delete=models.SET_NULL, editable=False, null=True, related_name='+')

    class Meta:
        verbose_name = verbose_name_plural = '国家规则'
        ordering = ['position', 'pk']

    def __str__(self):
        return self.name

    def get_absolute_url(self):
        return reverse('oversize-country', args=[self.slug])

    @classmethod
    def public(cls):
        return cls.objects.filter(live__isnull=False).select_related('live').order_by('live__position', 'pk')

    def clean(self):
        if self.pk and self.revisions.exists() and not Guide.objects.filter(pk=self.pk, slug=self.slug).exists():
            raise ValidationError({'slug': '已发布过的国家不可更改网址。'})

    @transaction.atomic
    def publish(self, user):
        guide = Guide.objects.select_for_update().get(pk=self.pk)
        guide.full_clean()
        for source in guide.sources.all():
            source.full_clean()
        for rule in guide.rules.filter(enabled=True).select_related('source'):
            rule.full_clean()
        data = snapshot(guide)
        if not data['rules']:
            raise ValidationError('请至少启用一条规则再发布。')
        if guide.live and guide.live.data == data and guide.live.position == guide.position:
            return False
        guide.live = guide.revisions.create(data=data, position=guide.position, editor=user.get_username())
        guide.save(update_fields=['live'])
        self.live = guide.live
        return True


class Source(models.Model):
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name='sources', verbose_name='国家')
    name = models.CharField('文件或机关名称', max_length=180)
    url = models.URLField('原文链接', max_length=900, validators=[URLValidator(schemes=['https', 'http'])])
    edition = models.CharField('版本、文号或适用说明', max_length=240)
    effective = models.DateField('生效日期', blank=True, null=True)
    checked = models.DateField('核对日期', default=timezone.localdate)

    class Meta:
        verbose_name = verbose_name_plural = '法规与资料来源'

    def __str__(self):
        return f'{self.guide} · {self.name}'


class Rule(models.Model):
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name='rules', verbose_name='国家')
    chapter = models.CharField('章节', max_length=20, choices=CHAPTERS)
    heading = models.CharField('适用车型、场景或问题', max_length=140)
    value = models.DecimalField('数值', max_digits=8, decimal_places=3, null=True, blank=True,
                                validators=[MinValueValidator(0)])
    unit = models.CharField('单位', max_length=10, blank=True, choices=[(x, x) for x in ('米','吨','吨/轴','吨/组','吨/线')])
    detail = models.TextField('适用条件、例外或回答')
    basis = models.CharField('依据类型', max_length=12, choices=EVIDENCE, default='pending')
    source = models.ForeignKey(Source, on_delete=models.PROTECT, related_name='rules', null=True, blank=True,
                               verbose_name='资料来源')
    clause = models.CharField('条款或附表', max_length=120, blank=True)
    position = models.PositiveIntegerField('章内排序', default=10)
    enabled = models.BooleanField('启用', default=True)

    class Meta:
        verbose_name = verbose_name_plural = '规则条目与问答'
        ordering = ['position', 'pk']

    def __str__(self):
        return self.heading

    def clean(self):
        if self.source_id and self.source.guide_id != self.guide_id:
            raise ValidationError({'source': '请选择本国的资料来源。'})
        if self.basis in ('law', 'official', 'history') and not self.source_id:
            raise ValidationError({'source': '法规、指引和历史版本必须标明出处。'})
        if self.basis == 'law' and not self.clause:
            raise ValidationError({'clause': '请填写法规条款。'})
        if (self.value is None) != (not self.unit):
            raise ValidationError({'unit': '数值和单位应一起填写。'})
        if self.value is not None and (self.basis in ('pending','advice') or self.chapter == 'faq'):
            raise ValidationError({'value': '数值栏只用于附有来源的限值。'})


class Revision(models.Model):
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name='revisions', verbose_name='国家')
    position = models.PositiveIntegerField('排序')
    created = models.DateTimeField('发布时间', auto_now_add=True)
    editor = models.CharField('发布人', max_length=150)
    data = models.JSONField('发布快照')

    class Meta:
        verbose_name = verbose_name_plural = '发布记录'
        ordering = ['-pk']

    def __str__(self):
        return f'#{self.pk} · {self.data["name"]} · {self.data["note"]}'
