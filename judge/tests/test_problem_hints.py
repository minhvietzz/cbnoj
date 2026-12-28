"""Problem hints: a hint opens once the user has made enough wrong submissions to the problem."""
from datetime import timedelta

from django.urls import reverse
from django.utils import timezone

from judge.models import Contest, ContestProblem, ProblemHint, Submission, SubmissionSource
from judge.tests.test_class_features import ClassFeatureBase, make_profile


class HintBase(ClassFeatureBase):
    def setUp(self):
        super().setUp()
        self.problem = self.problems[0]
        self.student = make_profile('hint_student')
        self.client.force_login(self.student.user)
        ProblemHint.objects.create(problem=self.problem, order=1, min_attempts=1, content='HINT-ONE-TEXT')
        ProblemHint.objects.create(problem=self.problem, order=2, min_attempts=3, content='HINT-TWO-TEXT')

    def submit(self, result, profile=None):
        sub = Submission.objects.create(
            user=profile or self.student, problem=self.problem, language=self.language, status='D',
            result=result, points=0 if result != 'AC' else 100, case_points=0, case_total=100, time=0.1, memory=1000)
        SubmissionSource.objects.create(submission=sub, source='x')
        return sub

    def page(self):
        return self.client.get(reverse('problem_detail', args=(self.problem.code,))).content.decode()


class HintUnlockTest(HintBase):
    def test_hints_are_locked_before_any_attempt(self):
        html = self.page()
        self.assertIn('problem-hints', html)
        self.assertNotIn('HINT-ONE-TEXT', html)
        self.assertNotIn('HINT-TWO-TEXT', html)

    def test_hints_open_one_by_one_with_wrong_submissions(self):
        self.submit('WA')
        html = self.page()
        self.assertIn('HINT-ONE-TEXT', html)
        self.assertNotIn('HINT-TWO-TEXT', html)
        self.submit('TLE')
        self.submit('RTE')
        self.assertIn('HINT-TWO-TEXT', self.page())

    def test_compile_errors_do_not_count(self):
        for _ in range(5):
            self.submit('CE')
        self.assertNotIn('HINT-ONE-TEXT', self.page())

    def test_other_users_submissions_do_not_count(self):
        other = make_profile('hint_other')
        self.submit('WA', other)
        self.assertNotIn('HINT-ONE-TEXT', self.page())

    def test_solving_the_problem_opens_everything(self):
        self.submit('AC')
        html = self.page()
        self.assertIn('HINT-ONE-TEXT', html)
        self.assertIn('HINT-TWO-TEXT', html)

    def test_anonymous_sees_no_hint_box(self):
        self.client.logout()
        self.assertNotIn('problem-hints', self.page())

    def test_problem_without_hints_has_no_box(self):
        ProblemHint.objects.all().delete()
        self.submit('WA')
        self.assertNotIn('problem-hints', self.page())

    def test_editor_sees_all_hints(self):
        admin = make_profile('hint_admin')
        admin.user.is_superuser = True
        admin.user.is_staff = True
        admin.user.save()
        self.client.force_login(admin.user)
        html = self.page()
        self.assertIn('HINT-ONE-TEXT', html)
        self.assertIn('HINT-TWO-TEXT', html)


class HintHiddenInContestTest(HintBase):
    def test_no_hints_while_problem_is_in_a_running_contest(self):
        now = timezone.now()
        contest = Contest.objects.create(key='hintlive', name='hintlive', start_time=now - timedelta(hours=1),
                                         end_time=now + timedelta(hours=2), is_visible=True, format_name='default')
        ContestProblem.objects.create(contest=contest, problem=self.problem, points=100, order=1)
        self.submit('WA')
        html = self.page()
        self.assertNotIn('problem-hints', html)
        self.assertNotIn('HINT-ONE-TEXT', html)

    def test_hints_return_after_the_contest_ends(self):
        now = timezone.now()
        contest = Contest.objects.create(key='hintold', name='hintold', start_time=now - timedelta(days=2),
                                         end_time=now - timedelta(days=1), is_visible=True, format_name='default')
        ContestProblem.objects.create(contest=contest, problem=self.problem, points=100, order=1)
        self.submit('WA')
        self.assertIn('HINT-ONE-TEXT', self.page())
