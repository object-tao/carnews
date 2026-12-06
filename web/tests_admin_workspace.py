from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase, override_settings
from faq.models import Category, Question


@override_settings(SECURE_SSL_REDIRECT=False, STORAGES={'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'}, 'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'}})
class WorkspaceAccessTests(TestCase):
    def test_dashboard_statistics_and_shortcuts_respect_model_permissions(self):
        category = Category.objects.get(slug='basics')
        Question.objects.create(category=category, question='测试问答', short_answer='测试回答')
        user = get_user_model().objects.create_user('limited-workspace-editor', is_staff=True)
        user.user_permissions.add(Permission.objects.get(content_type__app_label='faq', codename='view_question'))
        self.client.force_login(user)
        response = self.client.get('/admin/')
        self.assertContains(response, '内容工作台')
        self.assertContains(response, 'FAQ 问答')
        self.assertContains(response, '/admin/faq/question/')
        self.assertNotContains(response, '内容文章')
        self.assertNotContains(response, '接口与生成设置')
        self.assertNotContains(response, '/admin/faq_ai/generation/add/')
        self.assertEqual(self.client.get('/admin/web/article/').status_code, 403)
        self.client.logout()
        self.assertRedirects(self.client.get('/admin/'), '/admin/login/?next=/admin/', fetch_redirect_response=False)
