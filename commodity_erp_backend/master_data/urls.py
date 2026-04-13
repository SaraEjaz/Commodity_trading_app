from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import PartyViewSet, CommodityViewSet

router = DefaultRouter()
router.register(r'parties', PartyViewSet, basename='party')
router.register(r'commodities', CommodityViewSet, basename='commodity')

urlpatterns = [
    path('', include(router.urls)),
]
