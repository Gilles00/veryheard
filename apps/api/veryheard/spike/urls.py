from django.urls import path

from veryheard.spike import views

urlpatterns = [
    path("v1/_spike/whoami", views.WhoAmI.as_view()),
    path("v1/_spike/remember", views.Remember.as_view()),
    path("v1/_spike/pool-state", views.PoolState.as_view()),
    path("v1/_spike/fail", views.Fail.as_view()),
    path("v1/_spike/stream", views.Stream.as_view()),
    path("v1/_spike/astream", views.astream),
]
