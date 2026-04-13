from decimal import Decimal

from rest_framework import status
from rest_framework.test import APITestCase

from master_data.models import Commodity, Party
from meals_trading.models import Deal, Lifting, ReceiverSchedule

from .models import ShipmentInvoice


class ShipmentInvoiceApiTests(APITestCase):
    def setUp(self):
        commodity = Commodity.objects.create(name="Canola Meal")
        seller = Party.objects.create(name="Seller House", party_type="SELLER")
        buyer = Party.objects.create(name="Buyer House", party_type="BUYER")
        receiver = Party.objects.create(name="Receiver Depot", party_type="RECEIVER")
        invoice_party = Party.objects.create(name="Accounts Payable", party_type="INVOICE_PARTY")

        deal = Deal.objects.create(
            contract_id="MD-2026-002",
            commodity=commodity,
            total_qty=Decimal("150.00"),
            seller=seller,
            principal_buyer=buyer,
        )
        schedule = ReceiverSchedule.objects.create(
            deal=deal,
            receiver=receiver,
            expected_qty=Decimal("150.00"),
            invoice_party=invoice_party,
        )
        lifting = Lifting.objects.create(
            deal=deal,
            receiver_schedule=schedule,
            vehicle_no="INV-111",
            quantity_mt=Decimal("25.00"),
            invoice_party=invoice_party,
        )
        self.invoice = ShipmentInvoice.objects.create(
            invoice_no="MD-INV-2026-0001",
            deal=deal,
            lifting=lifting,
            main_buyer=buyer,
            receiver_party=receiver,
            invoice_party=invoice_party,
            invoice_type="Buyer",
            allocated_qty=Decimal("150.00"),
            quantity=Decimal("25.00"),
            commission_amount=Decimal("250000.00"),
            commission_rule_applied="Per MT: Rs 10000.00",
            amount=Decimal("250000.00"),
        )
        self.url = "/api/meals/invoices/"

    def test_lists_invoice_records_with_expected_fields(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        invoice = response.data[0]

        self.assertEqual(invoice["invoice_no"], self.invoice.invoice_no)
        self.assertEqual(invoice["deal_contract_id"], self.invoice.deal.contract_id)
        self.assertEqual(invoice["main_buyer_name"], self.invoice.main_buyer.name)
        self.assertEqual(invoice["receiver_name"], self.invoice.receiver_party.name)
        self.assertEqual(invoice["invoice_party_name"], self.invoice.invoice_party.name)
        self.assertEqual(invoice["invoice_type"], self.invoice.invoice_type)
        self.assertEqual(invoice["allocated_qty"], "150.00")
        self.assertEqual(invoice["commission_amount"], "250000.00")
        self.assertEqual(invoice["commission_rule_applied"], "Per MT: Rs 10000.00")
        self.assertEqual(invoice["status"], "UNPAID")
