from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('judge', '0263_profile_problem_ui_default'),
    ]

    operations = [
        migrations.CreateModel(
            name='PolygonAccount',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('api_key', models.CharField(blank=True, max_length=128, verbose_name='API key')),
                ('api_secret', models.CharField(blank=True, max_length=256, verbose_name='API secret')),
                ('api_url', models.CharField(blank=True, help_text='Leave blank for https://polygon.codeforces.com',
                                             max_length=200, verbose_name='API URL')),
                ('updated', models.DateTimeField(auto_now=True, verbose_name='last updated')),
            ],
            options={
                'verbose_name': 'Polygon account',
                'verbose_name_plural': 'Polygon account',
            },
        ),
    ]
