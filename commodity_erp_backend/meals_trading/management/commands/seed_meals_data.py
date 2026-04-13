import random
from datetime import timedelta
from django.utils import timezone
from django.core.management.base import BaseCommand
from master_data.models import Party, Commodity
from meals_trading.models import Deal, ReceiverSchedule

class Command(BaseCommand):
    help = 'Seeds database with initial dummy data for meals trading.'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding Master Data...')
        
        # 1. Create Commodities
        commodities = [
            Commodity.objects.get_or_create(name='Soybean Meal', description='High protein feed')[0],
            Commodity.objects.get_or_create(name='Canola Meal', description='Medium protein feed')[0],
            Commodity.objects.get_or_create(name='Sunflower Meal', description='Standard feed')[0],
        ]

        # 2. Create Parties
        sellers = [
            Party.objects.get_or_create(name='Agri Corp Ltd', party_type='SELLER', ntn='100100-1')[0],
            Party.objects.get_or_create(name='Global Feed Suppliers', party_type='SELLER', ntn='100200-2')[0]
        ]
        
        buyers = [
            Party.objects.get_or_create(name='Poultry Farms Inc', party_type='BUYER', ntn='200100-1')[0],
            Party.objects.get_or_create(name='Midwest Livestock', party_type='BUYER', ntn='200200-2')[0]
        ]

        receivers = [
            Party.objects.get_or_create(name='Farm Branch A', party_type='RECEIVER')[0],
            Party.objects.get_or_create(name='Farm Branch B', party_type='RECEIVER')[0],
            Party.objects.get_or_create(name='Storage Silo X', party_type='RECEIVER')[0],
        ]

        invoice_parties = [
            Party.objects.get_or_create(name='Billing Dept - Poultry', party_type='INVOICE_PARTY')[0],
            Party.objects.get_or_create(name='Central Accounts', party_type='INVOICE_PARTY')[0],
        ]
        
        self.stdout.write('Master data seeded successfully.')

        # 3. Create Deals
        self.stdout.write('Seeding Deals Data...')
        
        # Clear existing deals to prevent duplicates if run multiple times
        Deal.objects.all().delete()

        deal1 = Deal.objects.create(
            contract_id='DL-2024-1001',
            commodity=commodities[0], # Soybean
            total_qty=1000.00,
            seller=sellers[0],
            principal_buyer=buyers[0],
            commission_payer='BOTH',
            commission_basis='PER_MT',
            buyer_side_rate=100.00,
            seller_side_rate=50.00,
            status='OPEN'
        )
        ReceiverSchedule.objects.create(
            deal=deal1,
            receiver=receivers[0],
            expected_qty=500.00,
            invoice_party=invoice_parties[0],
            payment_responsibility='BUYER_PAYS',
            remarks='First tranche'
        )
        ReceiverSchedule.objects.create(
            deal=deal1,
            receiver=receivers[1],
            expected_qty=500.00,
            invoice_party=invoice_parties[0],
            payment_responsibility='BUYER_PAYS'
        )

        deal2 = Deal.objects.create(
            contract_id='DL-2024-1002',
            commodity=commodities[1], # Canola
            total_qty=500.00,
            seller=sellers[1],
            principal_buyer=buyers[1],
            commission_payer='SELLER',
            commission_basis='FIXED',
            seller_side_rate=25000.00, # Flat
            status='PARTIAL'
        )
        ReceiverSchedule.objects.create(
            deal=deal2,
            receiver=receivers[2],
            expected_qty=500.00,
            invoice_party=invoice_parties[1],
            payment_responsibility='RECEIVER_PAYS'
        )

        deal3 = Deal.objects.create(
            contract_id='DL-2024-1003',
            commodity=commodities[2], # Sunflower
            total_qty=200.00,
            seller=sellers[0],
            principal_buyer=buyers[1],
            commission_payer='BUYER',
            commission_basis='PERCENTAGE',
            buyer_side_rate=1.5, # 1.5%
            status='OPEN'
        )
        ReceiverSchedule.objects.create(
            deal=deal3,
            receiver=receivers[0],
            expected_qty=200.00,
            invoice_party=invoice_parties[1],
            payment_responsibility='BUYER_PAYS'
        )

        self.stdout.write(self.style.SUCCESS('Successfully seeded dummy data! 3 Deals created.'))
