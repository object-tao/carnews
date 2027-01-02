from django.db import migrations

# Initial catalogue only. Later releases never reset an administrator's choices.
SOURCES = """asia|A|新疆政府·地方动态|https://www.xinjiang.gov.cn/xinjiang/dzdt/common_list.shtml
asia|A|新疆商务厅·通知公告|https://swt.xinjiang.gov.cn/xjswt/c114330/list.shtml
asia|A|阿拉山口市政府|https://www.alsk.gov.cn/
asia|A|塔城地区行政公署|https://www.xjtc.gov.cn/
asia|A|新疆交通运输厅|https://jtyst.xinjiang.gov.cn/
asia|A|哈萨克斯坦国家收入委员会|https://www.gov.kz/memleket/entities/kgd/press/news?lang=ru
asia|A|哈萨克斯坦交通部|https://www.gov.kz/memleket/entities/transport/press/news?lang=ru
asia|A|哈萨克斯坦总理府|https://primeminister.kz/ru/news
asia|A|土库曼斯坦海关|https://customs.gov.tm/ru/news/
asia|C|乌兹别克斯坦经济新闻|https://www.gazeta.uz/ru/economy/
asia|C|吉尔吉斯斯坦卡巴尔通讯社|https://ru.kabar.kg/
russia|A|俄罗斯口岸建设管理局|https://rosgranstroy.ru/press-center/news/
russia|B|俄罗斯国际公路运输协会|https://www.asmap.ru/
russia|B|白俄罗斯国际公路运输协会|https://bamap.org/
russia|A|满洲里市政府|https://www.manzhouli.gov.cn/
russia|A|黑龙江省商务厅|https://sswt.hlj.gov.cn/
europe|A|欧盟委员会交通总司|https://transport.ec.europa.eu/news-events/news_en
europe|A|欧盟委员会税务与海关总司|https://taxation-customs.ec.europa.eu/news_en
europe|A|英国交通部|https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=department-for-transport
europe|A|英国驾驶与车辆标准局|https://www.gov.uk/search/news-and-communications.atom?organisations%5B%5D=driver-and-vehicle-standards-agency
europe|B|国际道路运输联盟|https://www.iru.org/news-resources/newsroom
europe|C|Trans.INFO 欧洲货运|https://trans.info/en
caspian|B|欧洲高加索亚洲运输走廊|https://traceca-org.org/en/news/
caspian|A|阿塞拜疆海关|https://customs.gov.az/en/faydali/xeberler
caspian|B|跨里海国际运输路线协会|https://middlecorridor.com/en/press-center/news
southeast|A|云南省商务厅·商务信息|https://swt.yn.gov.cn/swxx/
southeast|A|云南省交通运输厅|https://jtyst.yn.gov.cn/
southeast|A|西双版纳州政府|https://www.xsbn.gov.cn/
southeast|C|越通社·经济|https://en.vietnamplus.vn/business/
southeast|A|新加坡陆路交通管理局|https://www.lta.gov.sg/content/ltagov/en/newsroom.html
china|A|中国交通运输部|https://www.mot.gov.cn/
china|A|国家移民管理局|https://www.nia.gov.cn/
china|B|中国物流与采购联合会|https://www.chinawuliu.com.cn/
china|B|中国道路运输协会|https://www.crta.org.cn/
southeast|C|老挝国家通讯社|https://kpl.gov.la/En/
europe|B|英国公路运输协会|https://www.rha.uk.net/News
europe|B|国际货运代理协会联合会|https://fiata.org/news/
europe|A|欧洲劳工管理局|https://www.ela.europa.eu/en/news
russia|A|欧亚经济委员会|https://eec.eaeunion.org/news/
asia|A|哈萨克斯坦贸易和一体化部|https://www.gov.kz/memleket/entities/mti/press/news?lang=ru
europe|B|英国物流协会|https://logistics.org.uk/media/press-releases"""
REGIONS = {'asia':'中亚卡航','russia':'中俄运输','europe':'中欧卡航','southeast':'东南亚卡航','caspian':'跨里海运输','china':'中国境内'}
TERMS = {'波基图':'巴克图','杜拉特':'都拉塔','Бахты':'巴克特（哈方）',
         'Хоргос':'霍尔果斯','Козловичи':'科兹洛维奇',
         'Григоровщина':'格里戈罗夫希纳','Алматы':'阿拉木图','Астана':'阿斯塔纳',
         'TIR':'国际公路运输公约（TIR）','FTL':'整车运输（FTL）'}


def seed(apps, schema_editor):
    regions=apps.get_model('newsdesk','Region')
    for slug,name in REGIONS.items():
        regions.objects.create(slug=slug,name=name)
    for line in SOURCES.splitlines():
        region,grade,name,url=line.split('|')
        apps.get_model('newsdesk','Source').objects.create(
            name=name,region=regions.objects.get(slug=region),url=url,grade=grade,
            enabled=True,trusted=grade in ('A','B'))
    for term,translation in TERMS.items():
        apps.get_model('newsdesk','Glossary').objects.create(term=term,translation=translation)
    apps.get_model('newsdesk','Settings').objects.create(pk=1)


class Migration(migrations.Migration):
    dependencies = [('newsdesk','0001_initial')]
    operations = [migrations.RunPython(seed,migrations.RunPython.noop)]
