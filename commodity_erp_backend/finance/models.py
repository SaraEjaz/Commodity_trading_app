from django.db import models
from meals_trading.models import Lifting, Deal
from master_data.models import Party

class ShipmentInvoice(models.Model):
    INVOICE_TYPE_CHOICES = (
        ("Buyer", "Buyer"),
        ("Seller", "Seller"),
    )

    invoice_no = models.CharField(max_length=100, blank=True, help_text="Manual invoice number from lifting dispatch")
    deal = models.ForeignKey(Deal, related_name='invoices', on_delete=models.PROTECT)
    lifting = models.ForeignKey(Lifting, related_name='invoices', on_delete=models.CASCADE)
    
    # Parties Breakdown
    main_buyer = models.ForeignKey(Party, related_name='invoices_as_buyer', on_delete=models.PROTECT)
    receiver_party = models.ForeignKey(Party, related_name='invoices_as_receiver', on_delete=models.SET_NULL, null=True, blank=True)
    invoice_party = models.ForeignKey(Party, related_name='invoices_as_payer', on_delete=models.PROTECT)
    invoice_type = models.CharField(max_length=10, choices=INVOICE_TYPE_CHOICES)
    
    # Value
    allocated_qty = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    commission_amount = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    commission_rule_applied = models.CharField(max_length=255, blank=True, default="")
    amount = models.DecimalField(max_digits=15, decimal_places=2, default=0) # Value calculated based on Deal rules
    
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["lifting", "invoice_type"],
                name="unique_invoice_type_per_lifting",
            ),
        ]

    def __str__(self):
        return f"Invoice {self.invoice_no} ({self.invoice_type} / Deal: {self.deal.contract_id})"

class CommissionLedger(models.Model):
    lifting = models.OneToOneField(Lifting, on_delete=models.CASCADE, related_name='commission_entry')
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Commission for {self.lifting.id}: {self.amount}"

class Payment(models.Model):
    party = models.ForeignKey(Party, on_delete=models.PROTECT)
    amount = models.DecimalField(max_digits=15, decimal_places=2)
    payment_date = models.DateTimeField(auto_now_add=True)
    reference = models.CharField(max_length=100)
    
    def __str__(self):
        return f"Payment {self.reference} from {self.party.name}"
