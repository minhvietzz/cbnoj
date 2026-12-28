from django.contrib.sites.models import Site
from django.core.management.base import BaseCommand, CommandError
from django.urls import reverse
from django.utils import translation

from judge.models import Profile
from judge.utils.codeforces_polygon import ImportPolygonError, PolygonImporter
from judge.utils.polygon_api import PolygonApiError, PolygonClient, fetch_full_package, resolve_problem_id


class Command(BaseCommand):
    help = 'import Codeforces Polygon full package'

    def add_arguments(self, parser):
        parser.add_argument('package', nargs='?', help='path to package in zip format (or use --polygon-id)')
        parser.add_argument('code', help='problem code')
        parser.add_argument('--polygon-id', help='fetch the newest full package of this Polygon problem (ID, name or link) '  # noqa: E501
                                                 'through the Polygon API instead of a zip path')
        parser.add_argument('--update', help='update the problem if it exists', action='store_true')
        parser.add_argument('--authors', help='username of problem author', nargs='*')
        parser.add_argument('--curators', help='username of problem curator', nargs='*')

    def handle(self, *args, **options):
        # Force using English
        translation.activate('en')

        problem_authors_args = options['authors'] or []
        problem_authors = []
        for username in problem_authors_args:
            try:
                profile = Profile.objects.get(user__username=username)
            except Profile.DoesNotExist:
                raise CommandError(f'user {username} does not exist')

            problem_authors.append(profile)

        problem_curators_args = options['curators'] or []
        problem_curators = []
        for username in problem_curators_args:
            try:
                profile = Profile.objects.get(user__username=username)
            except Profile.DoesNotExist:
                raise CommandError(f'user {username} does not exist')

            problem_curators.append(profile)

        downloaded = None
        package = options['package']
        try:
            if options['polygon_id']:
                if package:
                    raise CommandError('give either a package path or --polygon-id, not both')
                client = PolygonClient.from_settings()
                downloaded, info = fetch_full_package(client, resolve_problem_id(client, options['polygon_id']))
                print(f'Fetched {info["type"]} package revision {info.get("revision")} from Polygon')
                package = downloaded
            elif not package:
                raise CommandError('give a package path or --polygon-id')
            importer = PolygonImporter(
                package=package,
                code=options['code'],
                authors=problem_authors,
                curators=problem_curators,
                do_update=options['update'],
                interactive=True,
            )
            importer.run()
        except (ImportPolygonError, PolygonApiError) as e:
            raise CommandError(e)
        finally:
            if downloaded is not None:
                downloaded.close()

        problem_url = 'https://' + Site.objects.first().domain + reverse('problem_detail', args=[options['code']])
        print(f'Imported successfully. View problem at {problem_url}')
