from decimal import Decimal

from rest_framework import status
from rest_framework.test import APITestCase

from finance.models import ShipmentInvoice
from master_data.models import Commodity, Party

from .models import Deal, ReceiverSchedule


class LiftingApiTests(APITestCase):
    def setUp(self):
        self.commodity = Commodity.objects.create(name="Soybean Meal")
        self.seller = Party.objects.create(name="Agri Supplier", party_type="SELLER")
        self.buyer = Party.objects.create(name="Main Buyer", party_type="BUYER")
        self.receiver = Party.objects.create(name="Receiver A", party_type="RECEIVER")
        self.invoice_party = Party.objects.create(name="Billing Desk", party_type="INVOICE_PARTY")

        self.deal = Deal.objects.create(
            contract_id="MD-2026-001",
            commodity=self.commodity,
            total_qty=Decimal("100.00"),
            seller_rate=Decimal("150000.00"),
            seller=self.seller,
            principal_buyer=self.buyer,
            commission_payer="BOTH",
            commission_basis="PER_MT",
            buyer_side_rate=Decimal("20.00"),
            seller_side_rate=Decimal("10.00"),
            lifted_quantity=Decimal("20.00"),
            status="PARTIAL",
            execution_status="PARTIAL",
        )
        self.schedule = ReceiverSchedule.objects.create(
            deal=self.deal,
            receiver=self.receiver,
            expected_qty=Decimal("50.00"),
            lifted_quantity=Decimal("20.00"),
            execution_status="PARTIAL",
            invoice_party=self.invoice_party,
        )
        self.url = "/api/meals/liftings/"
        self.deals_url = "/api/meals/deals/"

    def test_lists_deals_with_safe_remaining_metrics(self):
        response = self.client.get(self.deals_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

        deal = response.data[0]
        self.assertEqual(deal["contract_id"], self.deal.contract_id)
        self.assertEqual(deal["lifted_quantity"], "20.00")
        self.assertEqual(deal["remaining_qty"], Decimal("80.00"))
        self.assertEqual(deal["seller_rate"], "150000.00")
        self.assertEqual(deal["receiver_schedules"][0]["remaining_qty"], Decimal("30.00"))

    def test_creates_deal_and_returns_serialized_response(self):
        payload = {
            "delivery_start_date": "2026-04-01",
            "delivery_end_date": "2026-04-10",
            "commodity": str(self.commodity.id),
            "total_qty": "120.00",
            "seller_rate": "145000.00",
            "seller": str(self.seller.id),
            "principal_buyer": str(self.buyer.id),
            "commission_payer": "BOTH",
            "commission_basis": "PER_MT",
            "seller_side_rate": "0.00",
            "buyer_side_rate": "0.00",
            "commission_remarks": "",
            "receiver_schedules": [
                {
                    "receiver": str(self.receiver.id),
                    "expected_qty": "120.00",
                    "invoice_party": str(self.invoice_party.id),
                    "payment_responsibility": "BUYER_PAYS",
                    "remarks": "Initial allocation",
                }
            ],
        }

        response = self.client.post(self.deals_url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("contract_id", response.data)
        self.assertEqual(response.data["lifted_quantity"], "0.00")
        self.assertEqual(response.data["remaining_qty"], Decimal("120.00"))
        self.assertEqual(response.data["seller_rate"], "145000.00")

    def test_rejects_updating_total_qty_below_already_lifted(self):
        payload = {
            "delivery_start_date": "2026-04-01",
            "delivery_end_date": "2026-04-10",
            "commodity": str(self.commodity.id),
            "total_qty": "19.99",
            "seller_rate": "155000.00",
            "seller": str(self.seller.id),
            "principal_buyer": str(self.buyer.id),
            "commission_payer": "BOTH",
            "commission_basis": "PER_MT",
            "seller_side_rate": "0.00",
            "buyer_side_rate": "0.00",
            "commission_remarks": "",
            "receiver_schedules": [
                {
                    "id": self.schedule.id,
                    "receiver": str(self.receiver.id),
                    "expected_qty": "50.00",
                    "invoice_party": str(self.invoice_party.id),
                    "payment_responsibility": "BUYER_PAYS",
                    "remarks": "Keep as is",
                }
            ],
        }

        response = self.client.put(f"{self.deals_url}{self.deal.id}/", payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("total_qty", response.data)

    def test_rejects_updating_receiver_expected_qty_below_lifted(self):
        payload = {
            "delivery_start_date": "2026-04-01",
            "delivery_end_date": "2026-04-10",
            "commodity": str(self.commodity.id),
            "total_qty": "100.00",
            "seller_rate": "155000.00",
            "seller": str(self.seller.id),
            "principal_buyer": str(self.buyer.id),
            "commission_payer": "BOTH",
            "commission_basis": "PER_MT",
            "seller_side_rate": "0.00",
            "buyer_side_rate": "0.00",
            "commission_remarks": "",
            "receiver_schedules": [
                {
                    "id": self.schedule.id,
                    "receiver": str(self.receiver.id),
                    "expected_qty": "19.99",
                    "invoice_party": str(self.invoice_party.id),
                    "payment_responsibility": "BUYER_PAYS",
                    "remarks": "Unsafe reduction",
                }
            ],
        }

        response = self.client.put(f"{self.deals_url}{self.deal.id}/", payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("receiver_schedules", response.data)

    def test_patch_updates_seller_rate(self):
        response = self.client.patch(
            f"{self.deals_url}{self.deal.id}/",
            {"seller_rate": "155000.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["seller_rate"], "155000.00")

        self.deal.refresh_from_db()
        self.assertEqual(self.deal.seller_rate, Decimal("155000.00"))

    def test_patch_rejects_updating_receiver_expected_qty_below_lifted(self):
        response = self.client.patch(
            f"{self.deals_url}{self.deal.id}/",
            {
                "receiver_schedules": [
                    {
                        "id": self.schedule.id,
                        "expected_qty": "19.99",
                    }
                ]
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("receiver_schedules", response.data)

    def test_blocks_deleting_deal_with_active_liftings(self):
        lift_payload = {
            "deal": self.deal.id,
            "receiver_schedule": self.schedule.id,
            "vehicle_no": "DEL-001",
            "quantity_mt": "5.00",
            "invoice_party": str(self.invoice_party.id),
            "remarks": "Create history before delete",
        }
        lift_response = self.client.post(self.url, lift_payload, format="json")
        self.assertEqual(lift_response.status_code, status.HTTP_201_CREATED)

        response = self.client.delete(f"{self.deals_url}{self.deal.id}/")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["detail"], "Cannot delete a deal with active liftings.")

    def test_deletes_deal_without_liftings(self):
        deletable_deal = Deal.objects.create(
            contract_id="MD-2026-099",
            commodity=self.commodity,
            total_qty=Decimal("10.00"),
            seller_rate=Decimal("100000.00"),
            seller=self.seller,
            principal_buyer=self.buyer,
        )

        response = self.client.delete(f"{self.deals_url}{deletable_deal.id}/")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Deal.objects.filter(id=deletable_deal.id).exists())

    def test_rejects_over_lifting_beyond_schedule_remaining(self):
        payload = {
            "deal": self.deal.id,
            "receiver_schedule": self.schedule.id,
            "vehicle_no": "ABC-123",
            "quantity_mt": "30.01",
            "invoice_party": str(self.invoice_party.id),
            "remarks": "Too much cargo",
        }

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("quantity_mt", response.data)

        self.deal.refresh_from_db()
        self.schedule.refresh_from_db()
        self.assertEqual(self.deal.lifted_quantity, Decimal("20.00"))
        self.assertEqual(self.schedule.lifted_quantity, Decimal("20.00"))

    def test_allows_exact_remaining_quantity_and_updates_states(self):
        payload = {
            "deal": self.deal.id,
            "receiver_schedule": self.schedule.id,
            "vehicle_no": "XYZ-789",
            "quantity_mt": "30.00",
            "invoice_party": str(self.invoice_party.id),
            "remarks": "Final receiver lifting",
        }

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        self.deal.refresh_from_db()
        self.schedule.refresh_from_db()

        self.assertEqual(self.deal.lifted_quantity, Decimal("50.00"))
        self.assertEqual(self.deal.execution_status, "PARTIAL")
        self.assertEqual(self.deal.status, "PARTIAL")
        self.assertEqual(self.schedule.lifted_quantity, Decimal("50.00"))
        self.assertEqual(self.schedule.execution_status, "DONE")
        invoices = ShipmentInvoice.objects.filter(deal=self.deal).order_by("invoice_type")

        self.assertEqual(invoices.count(), 2)

        buyer_invoice = invoices.get(invoice_type="Buyer")
        seller_invoice = invoices.get(invoice_type="Seller")

        self.assertEqual(buyer_invoice.invoice_party, self.buyer)
        self.assertEqual(buyer_invoice.allocated_qty, Decimal("100.00"))
        self.assertEqual(buyer_invoice.commission_amount, Decimal("600.00"))
        self.assertEqual(buyer_invoice.amount, Decimal("600.00"))
        self.assertEqual(buyer_invoice.commission_rule_applied, "Per MT: Rs 20.00")

        self.assertEqual(seller_invoice.invoice_party, self.seller)
        self.assertEqual(seller_invoice.allocated_qty, Decimal("100.00"))
        self.assertEqual(seller_invoice.commission_amount, Decimal("300.00"))
        self.assertEqual(seller_invoice.amount, Decimal("300.00"))
        self.assertEqual(seller_invoice.commission_rule_applied, "Per MT: Rs 10.00")

    def test_routes_buyer_invoice_to_receiver_when_receiver_pays(self):
        self.deal.commission_payer = "BUYER"
        self.deal.save(update_fields=["commission_payer"])
        self.schedule.payment_responsibility = "RECEIVER_PAYS"
        self.schedule.save(update_fields=["payment_responsibility"])

        payload = {
            "deal": self.deal.id,
            "receiver_schedule": self.schedule.id,
            "vehicle_no": "REC-321",
            "quantity_mt": "5.00",
            "invoice_party": str(self.invoice_party.id),
            "remarks": "Receiver billed directly",
        }

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        invoices = ShipmentInvoice.objects.filter(deal=self.deal)
        self.assertEqual(invoices.count(), 1)

        buyer_invoice = invoices.get(invoice_type="Buyer")
        self.assertEqual(buyer_invoice.invoice_party, self.receiver)
        self.assertEqual(buyer_invoice.allocated_qty, Decimal("50.00"))
        self.assertEqual(buyer_invoice.commission_amount, Decimal("100.00"))
