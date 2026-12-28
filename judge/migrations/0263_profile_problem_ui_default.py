from django.db import migrations, models


def everyone_to_workspace(apps, schema_editor):
    # Cột problem_ui trước đây mặc định 'old' nhưng không được dùng (mọi người đều thấy bố cục workspace),
    # nên 'old' = "chưa chọn". Đặt thành 'new' để hành vi hiện tại không đổi khi bắt đầu dùng lại cột này.
    Profile = apps.get_model('judge', 'Profile')
    Profile.objects.filter(problem_ui='old').update(problem_ui='new')


class Migration(migrations.Migration):

    dependencies = [
        ('judge', '0262_problem_view_all_testdata'),
    ]

    operations = [
        migrations.AlterField(
            model_name='profile',
            name='problem_ui',
            field=models.CharField(choices=[('old', 'Classic (VNOJ)'), ('new', 'Workspace (editor + try-run)')],
                                   default='new', max_length=3, verbose_name='problem page layout'),
        ),
        migrations.RunPython(everyone_to_workspace, migrations.RunPython.noop),
    ]
