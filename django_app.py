# Single-file Django service. A full project would split this into settings, urls and views.
import os, sys, django
from django.conf import settings
if not settings.configured:
    settings.configure(DEBUG=False, ROOT_URLCONF=__name__, SECRET_KEY=os.getenv("SECRET_KEY", "dev-only"),
                       ALLOWED_HOSTS=["localhost", "127.0.0.1", "testserver"])
    django.setup()
from django.http import JsonResponse
from django.urls import path
from django.views.decorators.http import require_GET
from django.core.wsgi import get_wsgi_application
from service import forecast, history

@require_GET
def forecast_view(request):
    try:
        return JsonResponse(forecast(int(request.GET.get("months", 12))))
    except ValueError as exc:
        return JsonResponse({"error": str(exc)}, status=400)

@require_GET
def history_view(request):
    return JsonResponse(history())

urlpatterns = [
    path("api/forecast/", forecast_view),
    path("api/history/", history_view),
]
application = get_wsgi_application()       # gunicorn django_app:application
