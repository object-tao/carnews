from django.db import migrations


def seed(apps, schema_editor):
    apps.get_model('faq_ai', 'Configuration').objects.get_or_create(pk=1)


class Migration(migrations.Migration):
    dependencies = [('faq_ai', '0002_invocation_receivedmessage')]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
