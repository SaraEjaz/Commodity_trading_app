from decimal import Decimal, ROUND_HALF_UP

from django.utils import timezone

from meals_trading.models import Deal, Lifting, ReceiverSchedule

from .models import ShipmentInvoice

ZERO = Decimal("0.00")
HUNDRED = Decimal("100")
TWO_PLACES = Decimal("0.01")


def normalize_decimal(value: Decimal | None) -> Decimal:
    return value if value is not None else ZERO


def quantize_amount(value: Decimal) -> Decimal:
    return normalize_decimal(value).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def format_decimal(value: Decimal) -> str:
    return f"{quantize_amount(value):.2f}"


def resolve_next_invoice_no(lifting: Lifting) -> str:
    """Use invoice_no from lifting if provided, otherwise generate one."""
    if lifting.invoice_no:
        return lifting.invoice_no
    # Fallback auto-generation if not provided
    last_invoice = ShipmentInvoice.objects.select_for_update().order_by("id").last()
    invoice_number = (last_invoice.id + 1) if last_invoice else 1
    return f"MD-INV-{timezone.now().year}-{invoice_number:04d}"


def resolve_buyer_invoice_party(
    deal: Deal,
    schedule: ReceiverSchedule | None,
    lifting: Lifting,
):
    if lifting.invoice_party.party_type in {"BUYER", "RECEIVER"}:
        return lifting.invoice_party

    if schedule and schedule.payment_responsibility == "RECEIVER_PAYS":
        return schedule.receiver

    return deal.principal_buyer


def resolve_allocated_qty(
    deal: Deal,
    schedule: ReceiverSchedule | None,
    invoice_type: str,
    invoice_party,
) -> Decimal:
    if invoice_type == "Seller":
        return normalize_decimal(deal.total_qty)

    if schedule and invoice_party.id == schedule.receiver_id:
        return normalize_decimal(schedule.expected_qty)

    return normalize_decimal(deal.total_qty)


def resolve_side_rate(deal: Deal, invoice_type: str) -> Decimal:
    if invoice_type == "Buyer":
        return normalize_decimal(deal.buyer_side_rate)
    return normalize_decimal(deal.seller_side_rate)


def resolve_percentage_base_rate(deal: Deal) -> Decimal:
    if normalize_decimal(deal.deal_amount) > ZERO and normalize_decimal(deal.total_qty) > ZERO:
        return normalize_decimal(deal.deal_amount) / normalize_decimal(deal.total_qty)
    return normalize_decimal(deal.seller_rate)


def describe_commission_rule(deal: Deal, rate: Decimal) -> str:
    formatted_rate = format_decimal(rate)
    if deal.commission_basis == "PER_MT":
        return f"Per MT: Rs {formatted_rate}"
    if deal.commission_basis == "PERCENTAGE":
        base_rate = format_decimal(resolve_percentage_base_rate(deal))
        return f"Percentage: {formatted_rate}% of Rs {base_rate}/MT"
    return f"Fixed Amount: Rs {formatted_rate} (pro-rated by lifted quantity)"


def calculate_commission_amount(
    deal: Deal,
    quantity: Decimal,
    allocated_qty: Decimal,
    rate: Decimal,
) -> Decimal:
    quantity = normalize_decimal(quantity)

    if deal.commission_basis == "PER_MT":
        return quantize_amount(quantity * rate)

    if deal.commission_basis == "PERCENTAGE":
        base_rate = resolve_percentage_base_rate(deal)
        return quantize_amount(quantity * base_rate * rate / HUNDRED)

    if allocated_qty <= ZERO:
        return ZERO

    return quantize_amount(rate * quantity / allocated_qty)


def generate_shipment_invoices_for_lifting(lifting: Lifting) -> list[ShipmentInvoice]:
    deal = lifting.deal
    schedule = lifting.receiver_schedule
    receiver_party = schedule.receiver if schedule else None
    created_invoices: list[ShipmentInvoice] = []

    invoice_configs: list[tuple[str, object]] = []
    if deal.commission_payer in {"BUYER", "BOTH"}:
        invoice_configs.append(
            ("Buyer", resolve_buyer_invoice_party(deal=deal, schedule=schedule, lifting=lifting))
        )
    if deal.commission_payer in {"SELLER", "BOTH"}:
        invoice_configs.append(("Seller", deal.seller))

    for invoice_type, invoice_party in invoice_configs:
        side_rate = resolve_side_rate(deal, invoice_type)
        allocated_qty = resolve_allocated_qty(
            deal=deal,
            schedule=schedule,
            invoice_type=invoice_type,
            invoice_party=invoice_party,
        )
        commission_amount = calculate_commission_amount(
            deal=deal,
            quantity=lifting.quantity_mt,
            allocated_qty=allocated_qty,
            rate=side_rate,
        )

        created_invoices.append(
            ShipmentInvoice.objects.create(
                invoice_no=resolve_next_invoice_no(lifting),
                deal=deal,
                lifting=lifting,
                main_buyer=deal.principal_buyer,
                receiver_party=receiver_party,
                invoice_party=invoice_party,
                invoice_type=invoice_type,
                allocated_qty=allocated_qty,
                quantity=lifting.quantity_mt,
                commission_amount=commission_amount,
                commission_rule_applied=describe_commission_rule(deal, side_rate),
                amount=commission_amount,
            )
        )

    return created_invoices
