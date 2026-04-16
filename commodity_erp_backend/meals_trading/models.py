from django.db import models
from master_data.models import Party, Commodity

class Deal(models.Model):
    STATUS_CHOICES = (
        ('OPEN', 'Open'),
        ('PARTIAL', 'Partially Lifted'),
        ('CLOSED', 'Closed'),
        ('CANCELLED', 'Cancelled'),
    )
    COMMISSION_PAYER_CHOICES = (
        ('SELLER', 'Seller'),
        ('BUYER', 'Buyer'),
        ('BOTH', 'Both'),
    )
    COMMISSION_BASIS_CHOICES = (
        ('PER_MT', 'Per MT'),
        ('PERCENTAGE', 'Percentage'),
        ('FIXED', 'Fixed Amount'),
    )
    UNIT_CHOICES = (
        ('MT', 'Metric Tons'),
        ('KG', 'Kilograms'),
    )

    contract_id = models.CharField(max_length=100, unique=True)
    deal_date = models.DateField(default=__import__('django.utils.timezone', fromlist=['now']).now)
    unit = models.CharField(max_length=10, choices=UNIT_CHOICES, default='MT')
    commodity = models.ForeignKey(Commodity, on_delete=models.PROTECT)
    total_qty = models.DecimalField(max_digits=12, decimal_places=2, help_text="Total Quantity in Metric Tons")
    seller_rate = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    seller = models.ForeignKey(Party, related_name='deals_as_seller', on_delete=models.PROTECT, limit_choices_to={'party_type': 'SELLER'})
    principal_buyer = models.ForeignKey(Party, related_name='deals_as_buyer', on_delete=models.PROTECT, limit_choices_to={'party_type': 'BUYER'})
    
    # Commission Config
    commission_payer = models.CharField(max_length=50, choices=COMMISSION_PAYER_CHOICES, default='BOTH')
    commission_basis = models.CharField(max_length=50, choices=COMMISSION_BASIS_CHOICES, default='PER_MT')
    buyer_side_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    seller_side_rate = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    commission_remarks = models.TextField(blank=True, null=True)
    
    total_commission = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    deal_amount = models.DecimalField(max_digits=15, decimal_places=2, help_text="Total amount finalized between seller and buyer", default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='OPEN')
    
    # State Tracking Math
    lifted_quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    execution_status = models.CharField(max_length=20, choices=[('PENDING', 'Pending'), ('PARTIAL', 'Partial'), ('DONE', 'Done')], default='PENDING')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Deal {self.contract_id} - {self.commodity.name}"

class ReceiverSchedule(models.Model):
    PAYMENT_CHOICES = (
        ('BUYER_PAYS', 'Principal Buyer Pays'),
        ('RECEIVER_PAYS', 'Receiver Pays Direct'),
    )
    deal = models.ForeignKey(Deal, related_name='receiver_schedules', on_delete=models.CASCADE)
    receiver = models.ForeignKey(Party, on_delete=models.PROTECT, limit_choices_to={'party_type': 'RECEIVER'}, related_name="schedules_as_receiver")
    expected_qty = models.DecimalField(max_digits=12, decimal_places=2)
    invoice_party = models.ForeignKey(Party, on_delete=models.PROTECT, limit_choices_to={'party_type': 'INVOICE_PARTY'}, related_name="schedules_as_invoice_party", null=True, blank=True)
    payment_responsibility = models.CharField(max_length=50, choices=PAYMENT_CHOICES, default='BUYER_PAYS')
    remarks = models.TextField(blank=True, null=True)

    # State Tracking Math
    lifted_quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    execution_status = models.CharField(max_length=20, choices=[('PENDING', 'Pending'), ('PARTIAL', 'Partial'), ('DONE', 'Done')], default='PENDING')

    def __str__(self):
        return f"{self.deal.contract_id} -> {self.receiver.name} ({self.expected_qty})"

class Lifting(models.Model):
    deal = models.ForeignKey(Deal, related_name='liftings', on_delete=models.CASCADE)
    receiver_schedule = models.ForeignKey(ReceiverSchedule, related_name='liftings', on_delete=models.SET_NULL, null=True, blank=True)
    invoice_no = models.CharField(max_length=100, blank=True, help_text="Manual invoice number provided by user")
    vehicle_no = models.CharField(max_length=50)
    quantity_mt = models.DecimalField(max_digits=12, decimal_places=2)
    invoice_party = models.ForeignKey(Party, on_delete=models.PROTECT, limit_choices_to={'party_type': 'INVOICE_PARTY'})
    dispatch_date = models.DateField(auto_now_add=True)
    remarks = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Lifting {self.id} for {self.deal.contract_id} ({self.quantity_mt} MT)"
