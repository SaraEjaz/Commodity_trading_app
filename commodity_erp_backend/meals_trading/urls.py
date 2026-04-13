from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DealViewSet, LiftingViewSet

router = DefaultRouter()
router.register(r'deals', DealViewSet, basename='deal')
router.register(r'liftings', LiftingViewSet, basename='lifting')

urlpatterns = [
    path('', include(router.urls)),
]
