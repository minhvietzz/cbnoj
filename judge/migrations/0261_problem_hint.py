import django.db.models.deletion
from django.db import migrations, models

import judge.models.problem


class Migration(migrations.Migration):

    dependencies = [
        ('judge', '0260_offline_exam'),
    ]

    operations = [
        migrations.CreateModel(
            name='ProblemHint',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('order', models.PositiveSmallIntegerField(default=1, help_text='Hints are shown in this order, smallest first.', verbose_name='hint number')),
                ('min_attempts', models.PositiveSmallIntegerField(default=2, help_text='The hint opens after the user has made this many wrong submissions to the problem (0 = always open). Users who solved the problem and problem editors see every hint.', verbose_name='wrong submissions to unlock')),
                ('content', models.TextField(validators=[judge.models.problem.disallowed_characters_validator], verbose_name='hint content')),
                ('problem', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='hints', to='judge.problem', verbose_name='associated problem')),
            ],
            options={
                'verbose_name': 'hint',
                'verbose_name_plural': 'hints',
                'ordering': ('order', 'id'),
            },
        ),
    ]
