from django.db import models

class Party(models.Model):
    PARTY_TYPES = (
        ('BUYER', 'Buyer'),
        ('SELLER', 'Seller'),
        ('RECEIVER', 'Receiver'),
        ('INVOICE_PARTY', 'Invoice Party'),
    )
    name = models.CharField(max_length=255)
    party_type = models.CharField(max_length=50, choices=PARTY_TYPES)
    ntn = models.CharField(max_length=100, blank=True, null=True, help_text="National Tax Number")
    strn = models.CharField(max_length=100, blank=True, null=True, help_text="Sales Tax Registration Number")
    credit_limit = models.DecimalField(max_digits=15, decimal_places=2, default=0.00)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.party_type})"

class Commodity(models.Model):
    name = models.CharField(max_length=255)  # e.g., Soybean Meal, Canola Meal
    description = models.TextField(blank=True, null=True)

    def __str__(self):
        return self.name
