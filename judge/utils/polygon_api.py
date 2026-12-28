"""Client for the Codeforces Polygon HTTP API (https://polygon.codeforces.com/api/...).

Used to import a *full* Polygon package straight from Polygon instead of downloading the zip by hand.
The request signature follows the algorithm of https://github.com/kunyavskiy/polygon-cli (problem.py,
``send_api_request``): ``apiSig = rand + sha512(rand/method?sorted_params#secret)``.

Credentials of the shared CBNoj Polygon account: admin site -> "Polygon account" (model PolygonAccount), or as a
fallback ``POLYGON_API_KEY`` / ``POLYGON_API_SECRET`` / ``POLYGON_API_URL`` in ``dmoj/local_settings.py``.
The feature is off while neither has both a key and a secret.

The secret is never logged and never put in an exception message.
"""
import hashlib
import json
import random
import tempfile
import time
import zipfile
from urllib.parse import parse_qs, urlparse

import requests
from django.conf import settings
from django.utils.translation import gettext as _

DEFAULT_URL = 'https://polygon.codeforces.com'
MAX_PACKAGE_BYTES = 400 * 1024 * 1024
# Only a "full" package carries the generated tests, and those are the linux/windows ones.
FULL_PACKAGE_TYPES = ('linux', 'windows')


class PolygonApiError(Exception):
    pass


def get_credentials():
    """(key, secret, url) from the admin-site "Polygon account" row, else from local_settings; None if neither is set."""  # noqa: E501
    from judge.models import PolygonAccount
    row = PolygonAccount.objects.filter(pk=1).first()
    if row is not None and row.api_key and row.api_secret:
        return row.api_key, row.api_secret, row.api_url or getattr(settings, 'POLYGON_API_URL', '') or DEFAULT_URL
    key, secret = getattr(settings, 'POLYGON_API_KEY', ''), getattr(settings, 'POLYGON_API_SECRET', '')
    if key and secret:
        return key, secret, getattr(settings, 'POLYGON_API_URL', '') or DEFAULT_URL
    return None


def is_configured():
    return get_credentials() is not None


def _b(value):
    return value if isinstance(value, bytes) else str(value).encode('utf-8')


class PolygonClient:
    def __init__(self, key, secret, base_url=DEFAULT_URL, timeout=(10, 120), session=None):
        self._key = key
        self._secret = secret
        self.base_url = base_url.rstrip('/')
        self.timeout = timeout
        self.session = session or requests.Session()

    @classmethod
    def from_settings(cls):
        credentials = get_credentials()
        if credentials is None:
            raise PolygonApiError(_('The Polygon account is not configured on this site.'))
        return cls(*credentials)

    def signed_params(self, method, params=None, now=None, rand=None):
        params = {k: v for k, v in (params or {}).items() if v is not None}
        params['apiKey'] = self._key
        params['time'] = int(time.time() if now is None else now)
        if rand is None:
            rand = bytes(random.SystemRandom().randint(0, 25) + ord('a') for _i in range(6))
        rand = _b(rand)
        pairs = sorted((_b(k), _b(v)) for k, v in params.items())
        text = rand + b'/' + _b(method) + b'?' + b'&'.join(k + b'=' + v for k, v in pairs) + b'#' + _b(self._secret)
        params['apiSig'] = (rand + hashlib.sha512(text).hexdigest().encode()).decode()
        return params

    def _post(self, method, params, stream=False):
        data = self.signed_params(method, params)
        try:
            return self.session.post(self.base_url + '/api/' + method,
                                     files={k: (None, str(v)) for k, v in data.items()},
                                     timeout=self.timeout, stream=stream)
        except requests.RequestException:
            raise PolygonApiError(_('Cannot reach Polygon. Please try again later.'))

    @staticmethod
    def _parse_json(content, method):
        try:
            data = json.loads(content.decode('utf-8'))
        except (ValueError, UnicodeDecodeError):
            raise PolygonApiError(_('Polygon returned an unexpected answer for %s.') % method)
        if data.get('status') != 'OK':
            raise PolygonApiError(_('Polygon refused the request: %s') % str(data.get('comment', ''))[:300])
        return data.get('result')

    def call(self, method, **params):
        resp = self._post(method, params)
        if resp.status_code not in (200, 400):
            raise PolygonApiError(_('Polygon answered HTTP %(code)s for %(method)s.') % {
                'code': resp.status_code, 'method': method})
        return self._parse_json(resp.content, method)

    # --- convenience wrappers -------------------------------------------------------------------------------------
    def problems_list(self, **filters):
        """Only ever call this WITH a filter (id / name / owner): the account sees many unrelated problems."""
        return self.call('problems.list', **filters) or []

    def contest_problems(self, contest_id):
        data = self.call('contest.problems', contestId=int(contest_id)) or {}
        if isinstance(data, dict):
            data = [dict(v, index=k) for k, v in data.items() if isinstance(v, dict)]
        return data

    def problem_packages(self, problem_id):
        return self.call('problem.packages', problemId=int(problem_id)) or []

    def download_package(self, problem_id, package_id, package_type, max_bytes=MAX_PACKAGE_BYTES):
        """Download a package zip into a temporary file (deleted when closed) and return it, rewound."""
        resp = self._post('problem.package', {'problemId': int(problem_id), 'packageId': int(package_id),
                                              'type': package_type}, stream=True)
        tmp = tempfile.NamedTemporaryFile(prefix='polygon-', suffix='.zip')
        try:
            if resp.status_code != 200 and 'json' not in resp.headers.get('Content-Type', ''):
                raise PolygonApiError(_('Polygon answered HTTP %(code)s for %(method)s.') % {
                    'code': resp.status_code, 'method': 'problem.package'})
            size = 0
            head = b''
            for chunk in resp.iter_content(chunk_size=1 << 20):
                if not chunk:
                    continue
                if len(head) < 4:
                    head += chunk[:4]
                size += len(chunk)
                if size > max_bytes:
                    raise PolygonApiError(_('The package is larger than %d MB.') % (max_bytes >> 20))
                tmp.write(chunk)
            tmp.flush()
            if not head.startswith(b'PK'):
                tmp.seek(0)
                body = tmp.read(4096)
                try:
                    json.loads(body.decode('utf-8'))
                except (ValueError, UnicodeDecodeError):
                    raise PolygonApiError(_('Polygon did not return a zip file.'))
                self._parse_json(body, 'problem.package')   # raises with Polygon's own message
                raise PolygonApiError(_('Polygon did not return a zip file.'))
            tmp.seek(0)
            return tmp
        except requests.RequestException:
            tmp.close()
            raise PolygonApiError(_('Cannot reach Polygon. Please try again later.'))
        except Exception:
            tmp.close()
            raise
        finally:
            resp.close()


def parse_reference(text):
    """Work out what the user pasted. Returns a dict: {'kind': 'problem', 'id': n} | {'kind': 'problem', 'name': s,
    'owner': s|None} | {'kind': 'contest', 'id': n}. Never talks to Polygon."""
    text = (text or '').strip()
    if not text:
        raise PolygonApiError(_('Enter a Polygon problem ID, name or link.'))
    low = text.lower()
    for prefix in ('contest:', 'contest ', 'list:'):
        if low.startswith(prefix) and text[len(prefix):].strip().isdigit():
            return {'kind': 'contest', 'id': int(text[len(prefix):].strip())}
    if text.isdigit():
        return {'kind': 'problem', 'id': int(text)}
    if '://' not in text and not low.startswith('polygon.'):
        return {'kind': 'problem', 'name': text, 'owner': None}
    url = urlparse(text if '://' in text else 'https://' + text)
    query = parse_qs(url.query)
    parts = [x for x in url.path.split('/') if x]
    for key in ('contestId', 'contest_id'):
        if query.get(key) and query[key][0].isdigit():
            return {'kind': 'contest', 'id': int(query[key][0])}
    for i, part in enumerate(parts):
        if part.lower() in ('contest', 'contests') and i + 1 < len(parts) and parts[i + 1].isdigit():
            return {'kind': 'contest', 'id': int(parts[i + 1])}
    for key in ('problemId', 'problem_id', 'id'):
        if query.get(key) and query[key][0].isdigit():
            return {'kind': 'problem', 'id': int(query[key][0])}
    for part in parts:
        if part.isdigit():
            return {'kind': 'problem', 'id': int(part)}
    if len(parts) >= 3 and parts[0].startswith('p'):
        return {'kind': 'problem', 'name': parts[-1], 'owner': parts[-2]}
    if parts:
        return {'kind': 'problem', 'name': parts[-1], 'owner': None}
    raise PolygonApiError(_('Could not find a problem in this link.'))


def _summary(p):
    return {'id': p.get('id'), 'name': p.get('name', ''), 'owner': p.get('owner', ''),
            'revision': p.get('revision', 0), 'modified': bool(p.get('modified')),
            'index': p.get('index', '')}


def lookup(client, text):
    """Check what the user pasted WITHOUT listing the account's problems. Returns {'kind', 'problems': [...]}:
    a single problem is looked up with a server-side filter (id, or name+owner); a Polygon contest/list is
    expanded into only its own problems."""
    ref = parse_reference(text)
    if ref['kind'] == 'contest':
        try:
            items = client.contest_problems(ref['id'])
        except PolygonApiError as e:
            raise PolygonApiError(_('Polygon list #%(id)s was not found or is not shared with the CBNoj account '
                                    '(%(why)s).') % {'id': ref['id'], 'why': e})
        items = [p for p in items if not p.get('deleted') and p.get('id')][:60]
        if not items:
            raise PolygonApiError(_('This Polygon list has no problems the CBNoj account can see.'))
        return {'kind': 'contest', 'contest_id': ref['id'], 'problems': [_summary(p) for p in items]}
    if 'id' in ref:
        found = [p for p in client.problems_list(id=ref['id']) if p.get('id') == ref['id']]
    else:
        extra = {'owner': ref['owner']} if ref['owner'] else {}
        found = []
        for spelling in dict.fromkeys((ref['name'], ref['name'].lower())):   # as typed, then lowercase
            found = [p for p in client.problems_list(name=spelling, **extra)
                     if (p.get('name') or '').lower() == ref['name'].lower()]
            if found:
                break
        if ref['owner']:
            found = [p for p in found if (p.get('owner') or '').lower() == ref['owner'].lower()]
    found = [p for p in found if not p.get('deleted')]
    if not found:
        raise PolygonApiError(_('This problem was not found or is not shared with the CBNoj Polygon account. '
                                'Share it with the account on Polygon first.'))
    return {'kind': 'problem', 'problems': [_summary(p) for p in found[:20]]}


def package_status(client, problem_id):
    """'ready' (a full package can be imported), 'building' or 'none' for one problem."""
    packages = client.problem_packages(problem_id)
    if pick_full_package(packages):
        return 'ready'
    if any(p.get('state') in ('RUNNING', 'PENDING') for p in packages):
        return 'building'
    return 'none'


def resolve_problem_id(client, text):
    """Turn what the user typed into one Polygon problem id (a pasted list must be narrowed down to one problem)."""
    ref = parse_reference(text)
    if ref['kind'] == 'problem' and 'id' in ref:
        return ref['id']
    result = lookup(client, text)
    if result['kind'] == 'contest':
        raise PolygonApiError(_('This is a list of problems. Check it and pick one problem from it.'))
    if len(result['problems']) > 1:
        raise PolygonApiError(_('Several problems are named "%(name)s" (IDs: %(ids)s). Use the ID instead.') % {
            'name': ref['name'][:80], 'ids': ', '.join(str(p['id']) for p in result['problems'][:8])})
    return int(result['problems'][0]['id'])


def pick_full_package(packages):
    """Newest READY full (linux/windows) package; linux wins a tie. Returns None when there is none."""
    ready = [p for p in packages if p.get('state') == 'READY' and p.get('type') in FULL_PACKAGE_TYPES]
    if not ready:
        return None
    return max(ready, key=lambda p: (p.get('revision', 0), p.get('creationTimeSeconds', 0), p.get('type') == 'linux'))


def fetch_full_package(client, problem_id):
    """Download the newest full package of a Polygon problem. Returns (file, package_info)."""
    packages = client.problem_packages(problem_id)
    package = pick_full_package(packages)
    if package is None:
        if any(p.get('state') in ('RUNNING', 'PENDING') for p in packages):
            raise PolygonApiError(_('The package of this problem is still being built on Polygon. '
                                    'Try again in a minute.'))
        raise PolygonApiError(_('This problem has no ready full package. On Polygon open the problem, go to '
                                'Packages and build a "Full" package, then try again.'))
    return client.download_package(problem_id, package['id'], package['type']), package


def default_import_config(package_file, base_config):
    """Fill in the statement/tutorial language choices that the web form asks the user for, so a package fetched
    straight from Polygon can be imported in one step."""
    import xml.etree.ElementTree as ET

    config = dict(base_config)
    config['polygon_to_site_language_map'] = {}
    zf = zipfile.ZipFile(package_file, 'r')
    try:
        root = ET.fromstring(zf.read('problem.xml'))
        languages, tutorial_languages = [], []
        for st in root.findall('.//statement[@type="application/x-tex"]'):
            language = st.get('language')
            languages.append(language)
            props_path = st.get('path', '').replace('problem.tex', 'problem-properties.json')
            try:
                tutorial = json.loads(zf.read(props_path).decode('utf-8')).get('tutorial')
            except (KeyError, ValueError):
                tutorial = None
            if isinstance(tutorial, str) and tutorial != '':
                tutorial_languages.append(language)
    finally:
        zf.close()
    package_file.seek(0)

    if len(languages) > 1:
        known = {'english': 'en', 'vietnamese': 'vi'}
        # the main statement is the one in the site's default language (same rule as the web form)
        preferred = [lang for lang, code in known.items() if code == settings.LANGUAGE_CODE] + ['english', 'vietnamese']
        main = next((lang for lang in preferred if lang in languages), languages[0])
        config['main_statement_language'] = main
        site_codes = {code for code, _name in settings.LANGUAGES}
        taken = {settings.LANGUAGE_CODE}
        for language in languages:
            site = known.get(language)
            if language != main and site in site_codes and site not in taken:
                config['polygon_to_site_language_map'][language] = site
                taken.add(site)
        config['skip_unmapped_languages'] = True
    if len(tutorial_languages) > 1:
        config['main_tutorial_language'] = config.get('main_statement_language') \
            if config.get('main_statement_language') in tutorial_languages else tutorial_languages[0]
    return config
