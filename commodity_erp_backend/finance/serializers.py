from rest_framework import serializers

from .models import Payment, ShipmentInvoice


class ShipmentInvoiceSerializer(serializers.ModelSerializer):
    deal_id = serializers.IntegerField(read_only=True)
    deal_contract_id = serializers.CharField(source="deal.contract_id", read_only=True)
    main_buyer_name = serializers.CharField(source="main_buyer.name", read_only=True)
    receiver_name = serializers.SerializerMethodField()
    invoice_party_name = serializers.CharField(source="invoice_party.name", read_only=True)
    lifting_date = serializers.DateField(source="lifting.dispatch_date", read_only=True)
    status = serializers.SerializerMethodField()

    class Meta:
        model = ShipmentInvoice
        fields = [
            "id",
            "invoice_no",
            "deal_id",
            "deal_contract_id",
            "lifting_date",
            "invoice_type",
            "main_buyer_name",
            "receiver_name",
            "invoice_party_name",
            "allocated_qty",
            "quantity",
            "commission_amount",
            "commission_rule_applied",
            "amount",
            "status",
        ]

    def get_receiver_name(self, obj: ShipmentInvoice) -> str | None:
        return obj.receiver_party.name if obj.receiver_party else None

    def get_status(self, obj: ShipmentInvoice) -> str:
        is_paid = Payment.objects.filter(reference=obj.invoice_no).exists()
        return "PAID" if is_paid else "UNPAID"
