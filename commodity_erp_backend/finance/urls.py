from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import ShipmentInvoiceViewSet

router = SimpleRouter()
router.register(r"invoices", ShipmentInvoiceViewSet, basename="invoice")

urlpatterns = [
    path("", include(router.urls)),
]
