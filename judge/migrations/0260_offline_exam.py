from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('judge', '0259_course_organization_lesson_assignment'),
    ]

    operations = [
        migrations.AddField(
            model_name='contest',
            name='allow_offline_exam',
            field=models.BooleanField(default=True, help_text='Let users take this contest alone in a timed exam mode (hidden ranking and scores until they hand in), whether the contest is running or over.', verbose_name='Allow offline exam'),
        ),
        migrations.AddField(
            model_name='contestparticipation',
            name='exam_mode',
            field=models.BooleanField(default=False, help_text='A private timed attempt: no ranking, no scores shown until the user hands in or the time is up.', verbose_name='offline exam'),
        ),
        migrations.AddField(
            model_name='contestparticipation',
            name='exam_end',
            field=models.DateTimeField(blank=True, db_index=True, help_text='When the offline exam ends (or ended).', null=True, verbose_name='offline exam end'),
        ),
        migrations.AddField(
            model_name='contestparticipation',
            name='exam_finished_at',
            field=models.DateTimeField(blank=True, help_text='Set when the user hands in the offline exam early.', null=True, verbose_name='handed in at'),
        ),
    ]
