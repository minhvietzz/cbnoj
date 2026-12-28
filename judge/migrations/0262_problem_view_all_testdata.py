from django.db import migrations


class Migration(migrations.Migration):
    """Thêm quyền chỉ-xem `judge.view_all_testdata` (xem dữ liệu test của mọi bài, không sửa được).
    Chỉ đổi Meta.permissions: không đổi cấu trúc bảng; bản ghi Permission được tạo bởi post_migrate."""

    dependencies = [
        ('judge', '0261_problem_hint'),
    ]

    operations = [
        migrations.AlterModelOptions(
            name='problem',
            options={'permissions': (
                ('see_private_problem', 'See hidden problems'),
                ('edit_own_problem', 'Edit own problems'),
                ('create_organization_problem', 'Create organization problem'),
                ('edit_all_problem', 'Edit all problems'),
                ('edit_public_problem', 'Edit all public problems'),
                ('problem_full_markup', 'Edit problems with full markup'),
                ('clone_problem', 'Clone problem'),
                ('upload_file_statement', 'Upload file-type statement'),
                ('change_public_visibility', 'Change is_public field'),
                ('change_manually_managed', 'Change is_manually_managed field'),
                ('see_organization_problem', 'See organization-private problems'),
                ('import_polygon_package', 'Import Codeforces Polygon package'),
                ('edit_type_group_all_problem', 'Edit type and group for all problems'),
                ('view_all_testdata', 'View test data of all problems (read-only)'),
            ), 'verbose_name': 'problem', 'verbose_name_plural': 'problems'},
        ),
    ]
