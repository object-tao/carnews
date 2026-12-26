from django.db import migrations
from oversize.seed_v1 import install


class Migration(migrations.Migration):
    dependencies = [('oversize', '0001_initial')]
    operations = [migrations.RunPython(install, migrations.RunPython.noop)]
