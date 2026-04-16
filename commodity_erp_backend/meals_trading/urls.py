from django.urls import path, include
from rest_framework.routers import SimpleRouter
from .views import DealViewSet, LiftingViewSet

router = SimpleRouter()
router.register(r'deals', DealViewSet, basename='deal')
router.register(r'liftings', LiftingViewSet, basename='lifting')

urlpatterns = [
    path('', include(router.urls)),
]
