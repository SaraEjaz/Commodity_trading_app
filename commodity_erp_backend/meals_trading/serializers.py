from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from finance.services import generate_shipment_invoices_for_lifting
from master_data.models import Commodity, Party

from .models import Deal, Lifting, ReceiverSchedule

ZERO = Decimal("0.00")


def normalize_decimal(value: Decimal | None) -> Decimal:
    return value if value is not None else ZERO


def clamp_remaining(total: Decimal | None, lifted: Decimal | None) -> Decimal:
    remaining = normalize_decimal(total) - normalize_decimal(lifted)
    return remaining if remaining > ZERO else ZERO


def resolve_execution_status(lifted: Decimal | None, allocated: Decimal | None) -> str:
    lifted = normalize_decimal(lifted)
    allocated = normalize_decimal(allocated)
    if lifted <= ZERO:
        return "PENDING"
    if lifted >= allocated:
        return "DONE"
    return "PARTIAL"


def resolve_deal_status(lifted: Decimal | None, total: Decimal | None) -> str:
    lifted = normalize_decimal(lifted)
    total = normalize_decimal(total)
    if lifted <= ZERO:
        return "OPEN"
    if lifted >= total:
        return "CLOSED"
    return "PARTIAL"


class PartySerializer(serializers.ModelSerializer):
    class Meta:
        model = Party
        fields = "__all__"


class CommoditySerializer(serializers.ModelSerializer):
    class Meta:
        model = Commodity
        fields = "__all__"


class ReceiverScheduleSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)
    receiver = serializers.CharField(write_only=True, required=False)
    receiver_id = serializers.IntegerField(read_only=True)
    receiver_name = serializers.CharField(source="receiver.name", read_only=True)
    invoice_party = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    invoice_party_id = serializers.IntegerField(read_only=True)
    invoice_party_name = serializers.SerializerMethodField()
    remaining_qty = serializers.SerializerMethodField()

    class Meta:
        model = ReceiverSchedule
        fields = [
            "id",
            "receiver",
            "receiver_id",
            "receiver_name",
            "expected_qty",
            "lifted_quantity",
            "remaining_qty",
            "execution_status",
            "invoice_party",
            "invoice_party_id",
            "invoice_party_name",
            "payment_responsibility",
            "remarks",
        ]
        read_only_fields = [
            "receiver_id",
            "receiver_name",
            "lifted_quantity",
            "remaining_qty",
            "execution_status",
            "invoice_party_id",
            "invoice_party_name",
        ]

    def get_invoice_party_name(self, obj: ReceiverSchedule) -> str | None:
        return obj.invoice_party.name if obj.invoice_party else None

    def get_remaining_qty(self, obj: ReceiverSchedule) -> Decimal:
        return clamp_remaining(obj.expected_qty, obj.lifted_quantity)


class LiftingNestedSerializer(serializers.ModelSerializer):
    """Simplified lifting serializer for nesting in DealSerializer"""
    receiver_schedule = serializers.PrimaryKeyRelatedField(read_only=True)
    receiver_name = serializers.SerializerMethodField()
    invoice_party_name = serializers.CharField(source="invoice_party.name", read_only=True)

    class Meta:
        model = Lifting
        fields = [
            "id",
            "receiver_schedule",
            "invoice_no",
            "vehicle_no",
            "quantity_mt",
            "invoice_party_name",
            "receiver_name",
            "dispatch_date",
        ]
        read_only_fields = fields

    def get_receiver_name(self, obj: Lifting) -> str | None:
        return obj.receiver_schedule.receiver.name if obj.receiver_schedule else None


class DealSerializer(serializers.ModelSerializer):
    receiver_schedules = ReceiverScheduleSerializer(many=True, required=False)
    liftings = LiftingNestedSerializer(many=True, read_only=True)
    commodity = serializers.CharField(write_only=True, required=False)
    commodity_id = serializers.IntegerField(read_only=True)
    commodity_name = serializers.CharField(source="commodity.name", read_only=True)
    seller = serializers.CharField(write_only=True, required=False)
    seller_id = serializers.IntegerField(read_only=True)
    seller_name = serializers.CharField(source="seller.name", read_only=True)
    principal_buyer = serializers.CharField(write_only=True, required=False)
    principal_buyer_id = serializers.IntegerField(read_only=True)
    buyer_name = serializers.CharField(source="principal_buyer.name", read_only=True)
    contract_id = serializers.CharField(read_only=True)
    remaining_qty = serializers.SerializerMethodField()
    total_commission_earned = serializers.SerializerMethodField()
    total_commission_received = serializers.SerializerMethodField()

    class Meta:
        model = Deal
        fields = [
            "id",
            "contract_id",
            "deal_date",
            "unit",
            "commodity",
            "commodity_id",
            "commodity_name",
            "total_qty",
            "seller_rate",
            "lifted_quantity",
            "remaining_qty",
            "seller",
            "seller_id",
            "seller_name",
            "principal_buyer",
            "principal_buyer_id",
            "buyer_name",
            "commission_payer",
            "commission_basis",
            "buyer_side_rate",
            "seller_side_rate",
            "commission_remarks",
            "total_commission",
            "deal_amount",
            "status",
            "execution_status",
            "created_at",
            "updated_at",
            "receiver_schedules",
            "liftings",
            "total_commission_earned",
            "total_commission_received",
        ]
        read_only_fields = [
            "id",
            "contract_id",
            "lifted_quantity",
            "remaining_qty",
            "status",
            "execution_status",
            "created_at",
            "updated_at",
            "commodity_id",
            "seller_id",
            "principal_buyer_id",
            "commodity_name",
            "seller_name",
            "buyer_name",
            "total_commission",
            "deal_amount",
            "total_commission_earned",
            "total_commission_received",
            "liftings",
        ]

    def get_remaining_qty(self, obj: Deal) -> Decimal:
        return clamp_remaining(obj.total_qty, obj.lifted_quantity)

    def get_total_commission_earned(self, obj: Deal) -> int:
        return 0

    def get_total_commission_received(self, obj: Deal) -> int:
        return 0

    def generate_deal_id(self) -> str:
        current_year = timezone.now().year
        prefix = f"MD-{current_year}-"
        last_deal = Deal.objects.filter(contract_id__startswith=prefix).order_by("contract_id").last()
        if last_deal:
            try:
                last_num = int(last_deal.contract_id.split("-")[-1])
                return f"{prefix}{last_num + 1:03d}"
            except ValueError:
                pass
        return f"{prefix}001"

    def _get_or_create_party(self, value: str, party_type: str) -> Party:
        if str(value).isdigit():
            return Party.objects.get(id=int(value))
        party, _ = Party.objects.get_or_create(name=value, party_type=party_type)
        return party

    def _get_or_create_commodity(self, value: str) -> Commodity:
        if str(value).isdigit():
            return Commodity.objects.get(id=int(value))
        commodity, _ = Commodity.objects.get_or_create(name=value)
        return commodity

    def _resolve_invoice_party(self, value: str | None) -> Party | None:
        if value in (None, ""):
            return None
        return self._get_or_create_party(value, "INVOICE_PARTY")

    def _validate_required_create_fields(self, data):
        if self.instance is not None:
            return

        missing_fields = []
        for field in ("commodity", "seller", "principal_buyer", "total_qty"):
            if field not in data or data[field] in (None, ""):
                missing_fields.append(field)

        if missing_fields:
            raise serializers.ValidationError(
                {field: "This field is required." for field in missing_fields}
            )

    def _validate_receiver_schedules(self, schedules_data, instance: Deal | None):
        if schedules_data is None:
            return

        messages: list[str] = []
        existing_schedules = (
            {schedule.id: schedule for schedule in instance.receiver_schedules.all()}
            if instance is not None
            else {}
        )
        submitted_existing_ids: set[int] = set()

        for index, schedule_data in enumerate(schedules_data, start=1):
            schedule_id = schedule_data.get("id")
            current_schedule = None
            if schedule_id is not None:
                current_schedule = existing_schedules.get(schedule_id)
                if current_schedule is None:
                    messages.append(
                        f"Receiver row {index} does not belong to this deal."
                    )
                    continue
                submitted_existing_ids.add(schedule_id)

            receiver_value = schedule_data.get("receiver")
            expected_qty = schedule_data.get(
                "expected_qty",
                current_schedule.expected_qty if current_schedule else None,
            )

            if current_schedule is None and receiver_value in (None, ""):
                messages.append(f"Receiver row {index} must include a receiver.")

            if expected_qty in (None, ""):
                messages.append(f"Receiver row {index} must include an expected quantity.")
                continue

            expected_qty = normalize_decimal(expected_qty)
            if expected_qty <= ZERO:
                messages.append(
                    f"Receiver row {index} must have an expected quantity greater than zero."
                )
                continue

            if (
                current_schedule is not None
                and expected_qty < normalize_decimal(current_schedule.lifted_quantity)
            ):
                messages.append(
                    f"Receiver '{current_schedule.receiver.name}' cannot be reduced below already lifted quantity {current_schedule.lifted_quantity} MT."
                )

        if instance is not None:
            for schedule in existing_schedules.values():
                if schedule.id not in submitted_existing_ids and (
                    normalize_decimal(schedule.lifted_quantity) > ZERO
                    or schedule.liftings.exists()
                ):
                    messages.append(
                        f"Cannot remove receiver '{schedule.receiver.name}' because liftings already exist."
                    )

        if messages:
            raise serializers.ValidationError({"receiver_schedules": messages})

    def validate(self, data):
        self._validate_required_create_fields(data)

        instance = self.instance
        total_qty = data.get("total_qty", instance.total_qty if instance else None)
        total_qty = normalize_decimal(total_qty)

        if total_qty <= ZERO:
            raise serializers.ValidationError(
                {"total_qty": "Total quantity must be greater than zero."}
            )

        if instance is not None and total_qty < normalize_decimal(instance.lifted_quantity):
            raise serializers.ValidationError(
                {
                    "total_qty": (
                        f"Total quantity cannot be less than already lifted quantity {instance.lifted_quantity} MT."
                    )
                }
            )

        self._validate_receiver_schedules(data.get("receiver_schedules"), instance)
        return data

    def _resolve_deal_relations(self, validated_data):
        if "commodity" in validated_data:
            validated_data["commodity"] = self._get_or_create_commodity(validated_data["commodity"])
        if "seller" in validated_data:
            validated_data["seller"] = self._get_or_create_party(validated_data["seller"], "SELLER")
        if "principal_buyer" in validated_data:
            validated_data["principal_buyer"] = self._get_or_create_party(
                validated_data["principal_buyer"],
                "BUYER",
            )
        return validated_data

    def _sync_receiver_schedules(self, deal: Deal, schedules_data):
        existing_schedules = {schedule.id: schedule for schedule in deal.receiver_schedules.all()}
        submitted_existing_ids: set[int] = set()

        for schedule_data in schedules_data:
            schedule_id = schedule_data.get("id")
            receiver_value = schedule_data.get("receiver")
            invoice_party_value = schedule_data.get("invoice_party", None)

            if schedule_id is not None:
                schedule = existing_schedules[schedule_id]
                submitted_existing_ids.add(schedule_id)

                if receiver_value not in (None, ""):
                    schedule.receiver = self._get_or_create_party(receiver_value, "RECEIVER")
                if "expected_qty" in schedule_data:
                    schedule.expected_qty = schedule_data["expected_qty"]
                if "invoice_party" in schedule_data:
                    schedule.invoice_party = self._resolve_invoice_party(invoice_party_value)
                if "payment_responsibility" in schedule_data:
                    schedule.payment_responsibility = schedule_data["payment_responsibility"]
                if "remarks" in schedule_data:
                    schedule.remarks = schedule_data["remarks"]

                schedule.execution_status = resolve_execution_status(
                    schedule.lifted_quantity,
                    schedule.expected_qty,
                )
                schedule.save()
                continue

            receiver = self._get_or_create_party(receiver_value, "RECEIVER")
            invoice_party = self._resolve_invoice_party(invoice_party_value)

            ReceiverSchedule.objects.create(
                deal=deal,
                receiver=receiver,
                expected_qty=schedule_data["expected_qty"],
                invoice_party=invoice_party,
                payment_responsibility=schedule_data.get("payment_responsibility", "BUYER_PAYS"),
                remarks=schedule_data.get("remarks"),
            )

        for schedule_id, schedule in existing_schedules.items():
            if schedule_id not in submitted_existing_ids:
                schedule.delete()

    def create(self, validated_data):
        schedules_data = validated_data.pop("receiver_schedules", [])
        validated_data = self._resolve_deal_relations(validated_data)

        with transaction.atomic():
            validated_data["contract_id"] = self.generate_deal_id()
            deal = Deal.objects.create(**validated_data)
            self._sync_receiver_schedules(deal, schedules_data)
            return deal

    def update(self, instance, validated_data):
        schedules_data = validated_data.pop("receiver_schedules", None)
        validated_data = self._resolve_deal_relations(validated_data)

        with transaction.atomic():
            for field, value in validated_data.items():
                setattr(instance, field, value)

            instance.execution_status = resolve_execution_status(
                instance.lifted_quantity,
                instance.total_qty,
            )
            if instance.status != "CANCELLED":
                instance.status = resolve_deal_status(instance.lifted_quantity, instance.total_qty)
            instance.save()

            if schedules_data is not None:
                self._sync_receiver_schedules(instance, schedules_data)

            return instance


class LiftingSerializer(serializers.ModelSerializer):
    invoice_party = serializers.CharField(write_only=True)
    invoice_party_name = serializers.CharField(source="invoice_party.name", read_only=True)
    deal_contract_id = serializers.CharField(source="deal.contract_id", read_only=True)
    receiver_name = serializers.SerializerMethodField()

    class Meta:
        model = Lifting
        fields = [
            "id",
            "deal",
            "deal_contract_id",
            "receiver_schedule",
            "receiver_name",
            "invoice_no",
            "vehicle_no",
            "quantity_mt",
            "invoice_party",
            "invoice_party_name",
            "dispatch_date",
            "remarks",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "deal_contract_id",
            "receiver_name",
            "invoice_party_name",
            "dispatch_date",
            "created_at",
        ]

    def get_receiver_name(self, obj: Lifting) -> str | None:
        return obj.receiver_schedule.receiver.name if obj.receiver_schedule else None

    def _validate_remaining_capacity(
        self,
        deal: Deal,
        schedule: ReceiverSchedule | None,
        quantity: Decimal,
    ) -> Decimal:
        if quantity <= ZERO:
            raise serializers.ValidationError(
                {"quantity_mt": "Quantity must be greater than zero."}
            )

        if schedule and schedule.deal_id != deal.id:
            raise serializers.ValidationError(
                {"receiver_schedule": "Selected receiver does not belong to this deal."}
            )

        has_receiver_schedules = deal.receiver_schedules.exists()
        if has_receiver_schedules and not schedule:
            raise serializers.ValidationError(
                {"receiver_schedule": "Please select a receiver for this deal."}
            )

        if not has_receiver_schedules and schedule:
            raise serializers.ValidationError(
                {"receiver_schedule": "This deal does not use receiver schedules."}
            )

        remaining = (
            clamp_remaining(schedule.expected_qty, schedule.lifted_quantity)
            if schedule
            else clamp_remaining(deal.total_qty, deal.lifted_quantity)
        )

        if quantity > remaining:
            raise serializers.ValidationError(
                {
                    "quantity_mt": (
                        f"Requested {quantity} exceeds remaining quantity {remaining}."
                    )
                }
            )

        return remaining

    def _resolve_invoice_party(self, value: str) -> Party:
        if str(value).isdigit():
            try:
                return Party.objects.get(id=int(value))
            except Party.DoesNotExist as exc:
                raise serializers.ValidationError(
                    {"invoice_party": "Selected invoice party does not exist."}
                ) from exc

        party, _ = Party.objects.get_or_create(
            name=value,
            defaults={"party_type": "INVOICE_PARTY"},
        )
        return party

    def validate(self, data):
        self._validate_remaining_capacity(
            deal=data["deal"],
            schedule=data.get("receiver_schedule"),
            quantity=data["quantity_mt"],
        )
        return data

    def create(self, validated_data):
        invoice_party_value = validated_data.pop("invoice_party")
        quantity = validated_data["quantity_mt"]

        with transaction.atomic():
            deal = Deal.objects.select_for_update().get(pk=validated_data["deal"].pk)
            validated_data["deal"] = deal

            schedule = validated_data.get("receiver_schedule")
            if schedule:
                schedule = (
                    ReceiverSchedule.objects.select_for_update()
                    .select_related("receiver")
                    .get(pk=schedule.pk, deal=deal)
                )
                validated_data["receiver_schedule"] = schedule

            self._validate_remaining_capacity(deal=deal, schedule=schedule, quantity=quantity)
            validated_data["invoice_party"] = self._resolve_invoice_party(invoice_party_value)

            lifting = super().create(validated_data)

            deal.lifted_quantity += quantity
            deal.execution_status = resolve_execution_status(
                deal.lifted_quantity,
                deal.total_qty,
            )
            if deal.status != "CANCELLED":
                deal.status = resolve_deal_status(deal.lifted_quantity, deal.total_qty)
            deal.save(update_fields=["lifted_quantity", "execution_status", "status", "updated_at"])

            if schedule:
                schedule.lifted_quantity += quantity
                schedule.execution_status = resolve_execution_status(
                    schedule.lifted_quantity,
                    schedule.expected_qty,
                )
                schedule.save(update_fields=["lifted_quantity", "execution_status"])

            generate_shipment_invoices_for_lifting(lifting)

            return lifting
