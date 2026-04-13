from rest_framework import viewsets

from .models import ShipmentInvoice
from .serializers import ShipmentInvoiceSerializer


class ShipmentInvoiceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = (
        ShipmentInvoice.objects.select_related(
            "deal",
            "lifting",
            "main_buyer",
            "receiver_party",
            "invoice_party",
        ).order_by("-created_at")
    )
    serializer_class = ShipmentInvoiceSerializer
