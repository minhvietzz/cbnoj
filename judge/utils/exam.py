"""
Helpers for the offline exam mode (a private, timed attempt of a contest whose ranking and scores stay hidden
until the user hands in or the time runs out).

Hiding is keyed on (user, contest): while a user has an unfinished offline exam in a contest, the verdicts and
scores of that user's submissions in that contest are hidden. The set of running exams is tiny, so it is read
once every few seconds per process instead of once per submission row.
"""
import time

from django.utils import timezone

_TTL = 5.0
_state = {'at': 0.0, 'pairs': frozenset()}


def active_exam_pairs():
    """Set of (user_id, contest_id) that currently have an unfinished offline exam."""
    now = time.monotonic()
    if now - _state['at'] > _TTL:
        from judge.models import ContestParticipation
        rows = ContestParticipation.objects.filter(exam_mode=True, exam_end__gt=timezone.now()) \
            .values_list('user_id', 'contest_id')
        _state['pairs'] = frozenset(rows)
        _state['at'] = now
    return _state['pairs']


def exam_changed(user_id=None):
    """Call after an exam starts or is handed in so this process (and the user's cached solve marks) refresh."""
    _state['at'] = 0.0
    if user_id is not None:
        from django.core.cache import cache
        cache.delete_many(['user_complete:%d' % user_id, 'user_attempted:%d' % user_id])


def is_exam_hidden(user_id, contest_id):
    return contest_id is not None and (user_id, contest_id) in active_exam_pairs()


def exam_contest_ids(profile_id):
    """Contest ids in which `profile_id` currently has an unfinished offline exam."""
    return [contest_id for user_id, contest_id in active_exam_pairs() if user_id == profile_id]
