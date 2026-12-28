"""CBNoj: tải file test lớn hơn 100 MB (giới hạn mỗi yêu cầu của Cloudflare) theo từng mảnh.

Trình duyệt gửi lần lượt các mảnh tới ProblemDataChunk, máy chủ nối vào một file tạm riêng của
(người dùng, bài, mã phiên tải). Khi bấm Lưu, ProblemDataView nhận mã phiên thay cho file và xử lý
file đã ghép như một file tải lên bình thường (attach_chunked_zip).
"""
import os
import re
import shutil
import time

from django.conf import settings
from django.core.files.uploadedfile import UploadedFile
from django.http import Http404, JsonResponse
from django.utils.translation import gettext as _

from judge.views.problem_data import ProblemManagerMixin

CHUNK_DIR = getattr(settings, 'CBN_CHUNK_UPLOAD_DIR', '/home/vnojsite/uploads/chunks')
MAX_TOTAL = getattr(settings, 'CBN_CHUNK_UPLOAD_MAX_SIZE', 500 * 1024 * 1024)
MAX_CHUNK = 50 * 1024 * 1024
FREE_SPACE_MARGIN = 1024 * 1024 * 1024
STALE_SECONDS = 24 * 3600
ID_RE = re.compile(r'[0-9a-f]{32}')


def part_path(user_id, problem_id, upload_id):
    if not ID_RE.fullmatch(upload_id or ''):
        return None
    return os.path.join(CHUNK_DIR, '%d-%d-%s.part' % (user_id, problem_id, upload_id))


def remove_quietly(path):
    try:
        os.remove(path)
    except OSError:
        pass


def clean_up(user_id):
    """Bỏ các file dở quá hạn và các file dở khác của chính người này (mỗi người một lượt tải)."""
    limit = time.time() - STALE_SECONDS
    for name in os.listdir(CHUNK_DIR):
        path = os.path.join(CHUNK_DIR, name)
        try:
            if name.startswith('%d-' % user_id) or os.path.getmtime(path) < limit:
                os.remove(path)
        except OSError:
            pass


def fail(message, status=400, **extra):
    return JsonResponse(dict(extra, error=message), status=status)


class ProblemDataChunk(ProblemManagerMixin):
    http_method_names = ['post']

    def post(self, request, *args, **kwargs):
        problem = self.get_object()
        if problem.is_archived:
            raise Http404()
        try:
            offset = int(request.GET['offset'])
            total = int(request.GET['total'])
            length = int(request.META.get('CONTENT_LENGTH') or 0)
        except (KeyError, ValueError):
            return fail('Bad request')
        path = part_path(request.user.id, problem.id, request.GET.get('id'))
        if path is None or request.content_type != 'application/octet-stream':
            return fail('Bad request')
        if total > MAX_TOTAL:
            return fail(_('File too large!'), 413)
        if not (0 <= offset < total and 0 < length <= MAX_CHUNK and offset + length <= total):
            return fail('Bad request')

        os.makedirs(CHUNK_DIR, mode=0o700, exist_ok=True)
        if offset == 0:
            clean_up(request.user.id)
            if shutil.disk_usage(CHUNK_DIR).free < 2 * total + FREE_SPACE_MARGIN:
                return fail(_('Not enough disk space on the server.'), 507)

        received = os.path.getsize(path) if os.path.exists(path) else 0
        if offset != received:
            # Gửi lại mảnh đã nhận (mất phản hồi): báo số byte đang có để trình duyệt đi tiếp.
            return fail('Offset mismatch', 409, received=received)

        with open(path, 'ab') as f:
            left = length
            while left:
                block = request.read(min(left, 1024 * 1024))
                if not block:
                    break
                f.write(block)
                left -= len(block)
            if left:
                f.truncate(offset)
                return fail('Incomplete chunk')
        return JsonResponse({'received': offset + length})


def attach_chunked_zip(request, problem):
    """Đưa file đã ghép vào request.FILES như file zip tải lên thường.

    Trả về (đường dẫn file tạm để xóa sau, thông báo lỗi)."""
    upload_id = request.POST.get('chunked_zip_id')
    if not upload_id:
        return None, None
    path = part_path(request.user.id, problem.id, upload_id)
    try:
        size = os.path.getsize(path) if path else -1
    except OSError:
        size = -1
    if size <= 0 or size > MAX_TOTAL or str(size) != request.POST.get('chunked_zip_size'):
        return None, _('The uploaded file is incomplete. Please upload it again.')
    name = os.path.basename(request.POST.get('chunked_zip_name') or '') or 'tests.zip'
    if not name.lower().endswith('.zip'):
        name += '.zip'
    request.FILES['problem-data-zipfile'] = UploadedFile(open(path, 'rb'), name=name,
                                                         content_type='application/zip', size=size)
    return path, None
