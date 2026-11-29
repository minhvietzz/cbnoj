"""Offline exam: a private timed attempt of a contest with hidden ranking and scores until it is handed in."""
from datetime import timedelta

from django.urls import reverse
from django.utils import timezone

from judge.models import Contest, ContestParticipation, ContestProblem, ContestSubmission, Submission, \
    SubmissionSource
from judge.tests.test_class_features import ClassFeatureBase, make_profile
from judge.utils.exam import exam_changed
from judge.utils.problems import user_completed_ids


class OfflineExamBase(ClassFeatureBase):
    def setUp(self):
        super().setUp()
        now = timezone.now()
        self.live = self.make_contest('live', now - timedelta(hours=1), now + timedelta(hours=3))
        self.over = self.make_contest('over', now - timedelta(days=3), now - timedelta(days=2))
        self.student = make_profile('ox_student')
        self.other = make_profile('ox_other')
        self.login(self.student)

    def make_contest(self, key, start, end, **kwargs):
        contest = Contest.objects.create(key=key, name=key, start_time=start, end_time=end, is_visible=True,
                                         format_name='default', **kwargs)
        for order, problem in enumerate(self.problems, 1):
            ContestProblem.objects.create(contest=contest, problem=problem, points=100, order=order)
        return contest

    def login(self, profile):
        self.client.logout()
        self.client.force_login(profile.user)

    def fresh_user(self):
        # `user.profile` is cached on the user object, so reload it to see the current contest.
        return type(self.student.user).objects.get(id=self.student.user_id)

    def start(self, key='live', minutes=30):
        response = self.client.post(reverse('contest_offline', args=(key,)), {'duration': minutes})
        exam_changed()
        return response

    def exam(self, key='live'):
        return ContestParticipation.objects.filter(
            contest__key=key, user=self.student, exam_mode=True).order_by('-virtual').first()

    def submit(self, participation, points=100, result='AC'):
        contest_problem = participation.contest.contest_problems.first()
        sub = Submission.objects.create(
            user=participation.user, problem=contest_problem.problem, language=self.language, status='D',
            result=result, points=points, case_points=points, case_total=100, time=0.1, memory=1000,
            contest_object=participation.contest)
        SubmissionSource.objects.create(submission=sub, source='x')
        ContestSubmission.objects.create(submission=sub, problem=contest_problem, participation=participation,
                                         points=points)
        participation.recompute_results()
        return sub


class StartOfflineExamTest(OfflineExamBase):
    def test_start_creates_a_timed_virtual_participation(self):
        self.assertEqual(self.client.get(reverse('contest_offline', args=('live',))).status_code, 200)
        self.assertEqual(self.start(minutes=45).status_code, 302)
        exam = self.exam()
        self.assertGreaterEqual(exam.virtual, 1)
        self.assertAlmostEqual((exam.exam_end - exam.real_start).total_seconds(), 45 * 60, delta=5)
        self.assertTrue(exam.exam_active)
        self.assertEqual(exam.end_time, exam.exam_end)
        self.student.refresh_from_db()
        self.assertEqual(self.student.current_contest_id, exam.id)

    def test_works_on_ended_contests_too(self):
        self.assertEqual(self.start('over', 20).status_code, 302)
        self.assertTrue(self.exam('over').exam_active)

    def test_duration_is_validated(self):
        self.start(minutes=1)
        self.start(minutes=99999)
        self.assertIsNone(self.exam())

    def test_not_started_contest_is_refused(self):
        now = timezone.now()
        self.make_contest('future', now + timedelta(days=1), now + timedelta(days=2))
        self.start('future')
        self.assertFalse(ContestParticipation.objects.filter(contest__key='future').exists())

    def test_switch_off_per_contest(self):
        Contest.objects.filter(key='live').update(allow_offline_exam=False)
        self.start()
        self.assertIsNone(self.exam())

    def test_disallow_virtual_blocks_ended_contests_only(self):
        Contest.objects.filter(key__in=('live', 'over')).update(disallow_virtual=True)
        self.start('over')
        self.assertIsNone(self.exam('over'))
        self.start('live')
        self.assertIsNotNone(self.exam('live'))

    def test_access_code_is_required(self):
        Contest.objects.filter(key='live').update(access_code='secret')
        self.client.post(reverse('contest_offline', args=('live',)), {'duration': 30, 'access_code': 'nope'})
        self.assertIsNone(self.exam())
        self.client.post(reverse('contest_offline', args=('live',)), {'duration': 30, 'access_code': 'secret'})
        self.assertIsNotNone(self.exam())

    def test_anonymous_goes_to_login(self):
        self.client.logout()
        self.assertEqual(self.client.get(reverse('contest_offline', args=('live',))).status_code, 302)

    def test_cannot_start_another_contest_or_join_while_in_an_exam(self):
        self.start('live')
        self.start('over')
        self.assertIsNone(self.exam('over'))
        self.client.post(reverse('contest_join', args=('over',)))
        self.assertFalse(ContestParticipation.objects.filter(contest__key='over', user=self.student).exists())
        # Asking for the same contest again just resumes the exam.
        self.assertEqual(self.client.get(reverse('contest_offline', args=('live',))).status_code, 302)
        self.assertEqual(ContestParticipation.objects.filter(contest__key='live', exam_mode=True).count(), 1)

    def test_cannot_start_while_in_a_different_live_contest(self):
        self.client.post(reverse('contest_join', args=('live',)))
        self.start('over')
        self.assertIsNone(self.exam('over'))


class HiddenDuringExamTest(OfflineExamBase):
    def setUp(self):
        super().setUp()
        self.start()
        self.part = self.exam()
        self.sub = self.submit(self.part)

    def test_rankings_are_closed(self):
        for name in ('contest_ranking', 'contest_public_ranking', 'contest_official_ranking'):
            response = self.client.get(reverse(name, args=('live',)))
            self.assertContains(response, 'Rankings are hidden while you are in an offline exam', msg_prefix=name)
        user = self.fresh_user()
        self.assertFalse(self.live.can_see_own_scoreboard(user))
        self.assertFalse(self.live.can_see_full_scoreboard(user))
        self.assertFalse(self.live.can_see_full_submission_list(user))
        self.login(self.other)
        self.assertEqual(self.client.get(reverse('contest_ranking', args=('live',))).status_code, 200)

    def test_verdict_and_score_of_the_submission_are_hidden(self):
        self.assertTrue(Submission.objects.get(id=self.sub.id).exam_hidden)
        status = self.client.get(reverse('submission_status', args=(self.sub.id,))).content.decode()
        self.assertIn('fa-lock', status)
        self.assertNotIn('>AC<', status)
        self.assertNotIn('100.00', status)
        cases = self.client.get(reverse('submission_testcases_query') + '?id=%d' % self.sub.id).content.decode()
        self.assertNotIn('Accepted', cases)
        row = self.client.get(reverse('all_submissions')).content.decode()
        self.assertIn('fa-lock', row)
        self.assertNotIn('>AC<', row)

    def test_solved_marks_are_hidden(self):
        self.assertNotIn(self.problems[0].id, user_completed_ids(self.student))
        self.assertNotIn('pr-done', self.client.get(reverse('contest_view', args=('live',))).content.decode())

    def test_hand_in_unhides_everything(self):
        response = self.client.post(reverse('contest_offline_finish', args=('live',)))
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response['Location'], reverse('contest_offline_result', args=('live', self.part.virtual)))
        self.part.refresh_from_db()
        self.student.refresh_from_db()
        self.assertFalse(self.part.exam_active)
        self.assertIsNotNone(self.part.exam_finished_at)
        self.assertIsNone(self.student.current_contest_id)

        self.assertFalse(Submission.objects.get(id=self.sub.id).exam_hidden)
        self.assertIn('>AC<', self.client.get(reverse('submission_status', args=(self.sub.id,))).content.decode())
        self.assertIn(self.problems[0].id, user_completed_ids(self.student))
        self.assertTrue(self.live.can_see_own_scoreboard(self.fresh_user()))

        result = self.client.get(response['Location'])
        self.assertEqual(result.status_code, 200)
        self.assertContains(result, '100')
        self.assertContains(self.client.get(reverse('contest_view', args=('live',))), 'offline/result')

    def test_leaving_is_the_same_as_handing_in(self):
        response = self.client.post(reverse('contest_leave', args=('live',)))
        self.assertIn('offline/result', response['Location'])
        self.part.refresh_from_db()
        self.assertFalse(self.part.exam_active)

    def test_running_out_of_time_ends_the_exam(self):
        ContestParticipation.objects.filter(id=self.part.id).update(exam_end=timezone.now() - timedelta(seconds=1))
        exam_changed()
        self.client.get(reverse('contest_view', args=('live',)))
        self.student.refresh_from_db()
        self.assertIsNone(self.student.current_contest_id)
        self.assertFalse(Submission.objects.get(id=self.sub.id).exam_hidden)

    def test_exam_never_shows_in_the_live_ranking(self):
        self.login(self.other)
        self.assertNotContains(self.client.get(reverse('contest_ranking', args=('live',))), 'ox_student')

    def test_result_is_private(self):
        self.client.post(reverse('contest_offline_finish', args=('live',)))
        self.login(self.other)
        response = self.client.get(reverse('contest_offline_result', args=('live', self.part.virtual)))
        self.assertEqual(response.status_code, 404)
