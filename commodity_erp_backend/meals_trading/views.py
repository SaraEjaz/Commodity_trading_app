from rest_framework import status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Deal, Lifting
from .serializers import DealSerializer, LiftingSerializer


class DealViewSet(viewsets.ModelViewSet):
    queryset = (
        Deal.objects.select_related("commodity", "seller", "principal_buyer")
        .prefetch_related(
            "receiver_schedules__receiver",
            "receiver_schedules__invoice_party",
            "liftings__receiver_schedule__receiver",
            "liftings__invoice_party",
        )
        .order_by("-created_at")
    )
    serializer_class = DealSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.liftings.exists() or instance.invoices.exists():
            raise ValidationError({"detail": "Cannot delete a deal with active liftings."})
        return super().destroy(request, *args, **kwargs)


class LiftingViewSet(viewsets.ModelViewSet):
    queryset = (
        Lifting.objects.select_related("deal", "receiver_schedule__receiver", "invoice_party")
        .order_by("-created_at")
    )
    serializer_class = LiftingSerializer
