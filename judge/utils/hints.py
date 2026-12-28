"""
Step-by-step problem hints: a hint opens once the user has made enough wrong submissions to the problem, so a
student who is stuck gets a nudge instead of giving up (and one who has not tried yet is not spoiled).

Nothing is shown to a user who is inside a contest or exam, nor while the problem belongs to a contest that is
running right now (the hint could leak the idea to people who have not joined yet).
"""
from django.utils import timezone

from judge.utils.exam import exam_contest_ids

# Results that count as a real wrong attempt (a compile error or an internal/judge error does not).
WRONG_RESULTS = ('WA', 'TLE', 'MLE', 'OLE', 'RTE', 'IR')


def _in_running_contest(problem):
    from judge.models import ContestProblem
    now = timezone.now()
    return ContestProblem.objects.filter(problem=problem, contest__start_time__lte=now,
                                         contest__end_time__gt=now).exists()


def hint_context(problem, user, in_contest, can_edit):
    """Hints of `problem` for `user`, or None if nothing should be shown."""
    if not user.is_authenticated or in_contest:
        return None
    hints = list(problem.hints.all())
    if not hints:
        return None
    if not can_edit and _in_running_contest(problem):
        return None

    from judge.models import Submission
    profile = user.profile
    submissions = Submission.objects.filter(user=profile, problem=problem)
    hidden_contests = exam_contest_ids(profile.id)
    if hidden_contests:
        submissions = submissions.exclude(contest_object_id__in=hidden_contests)
    solved = submissions.filter(result='AC').exists()
    wrong = submissions.filter(result__in=WRONG_RESULTS).count()
    open_all = solved or can_edit
    rows = [{'hint': hint, 'open': open_all or wrong >= hint.min_attempts,
             'missing': max(hint.min_attempts - wrong, 0)} for hint in hints]
    return {'rows': rows, 'wrong': wrong, 'solved': solved, 'any_open': any(row['open'] for row in rows)}
