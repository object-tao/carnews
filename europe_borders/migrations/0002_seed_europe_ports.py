from django.db import migrations


def seed(apps,schema_editor):
    Country=apps.get_model('web','Country')
    Checkpoint=apps.get_model('europe_borders','Checkpoint')
    apps.get_model('europe_borders','CollectorSettings').objects.get_or_create(pk=1)
    for slug,name,counterpart,country_name,country_slug,aliases,order in [
        ('kozlovichi','卡兹洛维奇','Kukuryki','波兰','poland',['козлович','кукурык'],0),
        ('grigorovshchina','格里戈洛夫希奇纳','Pāternieki','拉脱维亚','latvia',['григоровщин','патерниек'],1),
    ]:
        country=Country.objects.filter(name=country_name).first()
        if not country: country=Country.objects.create(name=country_name,slug=country_slug)
        Checkpoint.objects.get_or_create(slug=slug,defaults={'name':name,'counterpart':counterpart,'country':country,'aliases':aliases,'order':order})


class Migration(migrations.Migration):
    dependencies=[('europe_borders','0001_initial')]
    operations=[migrations.RunPython(seed,migrations.RunPython.noop)]
