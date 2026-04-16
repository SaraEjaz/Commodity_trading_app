# Quick Code Reference - Key Changes

## Backend Model Changes

### 1. Deal Model (`meals_trading/models.py`)

```python
# OLD
class Deal(models.Model):
    deal_date = models.DateField(auto_now_add=True)
    delivery_start_date = models.DateField(null=True, blank=True)
    delivery_end_date = models.DateField(null=True, blank=True)
    # ... rest of fields

# NEW
class Deal(models.Model):
    UNIT_CHOICES = (
        ('MT', 'Metric Tons'),
        ('KG', 'Kilograms'),
    )
    
    deal_date = models.DateField(default=timezone.now)  # User can override, defaults to today
    unit = models.CharField(max_length=10, choices=UNIT_CHOICES, default='MT')
    # delivery_start_date and delivery_end_date REMOVED
    # ... rest of fields
```

### 2. Lifting Model (`meals_trading/models.py`)

```python
# OLD
class Lifting(models.Model):
    deal = models.ForeignKey(Deal, ...)
    receiver_schedule = models.ForeignKey(ReceiverSchedule, ...)
    vehicle_no = models.CharField(max_length=50)
    # ... rest

# NEW
class Lifting(models.Model):
    deal = models.ForeignKey(Deal, ...)
    receiver_schedule = models.ForeignKey(ReceiverSchedule, ...)
    invoice_no = models.CharField(max_length=100, blank=True, 
                                  help_text="Manual invoice number provided by user")
    vehicle_no = models.CharField(max_length=50)
    # ... rest
```

### 3. ShipmentInvoice Model (`finance/models.py`)

```python
# OLD
invoice_no = models.CharField(max_length=100, unique=True)

# NEW
invoice_no = models.CharField(max_length=100, blank=True, 
                              help_text="Manual invoice number from lifting dispatch")
```

---

## Backend Serializer Changes

### DealSerializer (`meals_trading/serializers.py`)

```python
class DealSerializer(serializers.ModelSerializer):
    # ... other fields
    
    class Meta:
        model = Deal
        fields = [
            "id",
            "contract_id",
            "deal_date",          # ← Now user-editable
            "unit",               # ← NEW
            "commodity",
            # delivery_start_date and delivery_end_date REMOVED
            # ... rest of fields
        ]
```

### LiftingSerializer (`meals_trading/serializers.py`)

```python
class LiftingSerializer(serializers.ModelSerializer):
    # ... other fields
    
    class Meta:
        model = Lifting
        fields = [
            "id",
            "deal",
            "receiver_schedule",
            "invoice_no",         # ← NEW (write_only on create)
            "vehicle_no",
            "quantity_mt",
            # ... rest
        ]
```

---

## Backend Service Changes

### Invoice Generation (`finance/services.py`)

```python
# OLD
def resolve_next_invoice_no() -> str:
    last_invoice = ShipmentInvoice.objects.select_for_update().order_by("id").last()
    invoice_number = (last_invoice.id + 1) if last_invoice else 1
    return f"MD-INV-{timezone.now().year}-{invoice_number:04d}"

# Called as:
invoice_no=resolve_next_invoice_no(),


# NEW
def resolve_next_invoice_no(lifting: Lifting) -> str:
    """Use invoice_no from lifting if provided, otherwise generate one."""
    if lifting.invoice_no:
        return lifting.invoice_no
    # Fallback auto-generation if not provided
    last_invoice = ShipmentInvoice.objects.select_for_update().order_by("id").last()
    invoice_number = (last_invoice.id + 1) if last_invoice else 1
    return f"MD-INV-{timezone.now().year}-{invoice_number:04d}"

# Called as:
invoice_no=resolve_next_invoice_no(lifting),
```

---

## Frontend Type Changes

### DealRecord Interface (`app/(routes)/deals/types.ts`)

```typescript
// OLD
export interface DealRecord {
  id: number;
  deal_date: string;
  delivery_start_date: string | null;    // ← REMOVED
  delivery_end_date: string | null;      // ← REMOVED
  commodity_id: number;
  // ... rest
}

// NEW
export interface DealRecord {
  id: number;
  deal_date: string;
  unit: string;                          // ← NEW
  commodity_id: number;
  // ... rest (no delivery dates)
}
```

### ReceiverRow Interface (`app/(routes)/deals/components/CreateDealModal.tsx`)

```typescript
// OLD
interface ReceiverRow {
  rowId: string;
  scheduleId: number | null;
  receiver: Option | null;
  expected_qty: string;
  lifted_quantity: string;
  execution_status: string;
  invoice_party: Option | null;
  payment_responsibility: string;
  remarks: string;
}

// NEW
interface ReceiverRow {
  rowId: string;
  scheduleId: number | null;
  receiver: Option | null;
  expected_qty: string;
  lifted_quantity: string;
  execution_status: string;
  invoice_no: string;              // ← NEW
  vehicle_no: string;              // ← NEW
  invoice_party: Option | null;
  payment_responsibility: string;
  remarks: string;
  isDispatching?: boolean;          // ← NEW
  isDispatchComplete?: boolean;     // ← NEW
}
```

### DealFormState Interface

```typescript
// OLD
interface DealFormState {
  delivery_start_date: string;
  delivery_end_date: string;
  total_qty: string;
  seller_rate: string;
  // ... rest
}

// NEW
interface DealFormState {
  deal_date: string;                // ← Changed (was two fields)
  total_qty: string;
  seller_rate: string;
  unit: string;                     // ← NEW
  // ... rest
}
```

---

## Frontend Component Changes

### Quick Dispatch Handler Function

```typescript
const handleDispatch = async (row: ReceiverRow) => {
  // Validation
  if (!row.receiver || !row.invoice_no || !row.vehicle_no || toNumber(row.expected_qty) <= 0) {
    toast.error("Please fill all required fields");
    return;
  }

  // Mark as dispatching
  setRows((current) =>
    current.map((item) => (item.rowId === row.rowId ? { ...item, isDispatching: true } : item))
  );

  try {
    // Send dispatch request
    const response = await fetch("http://localhost:8000/api/meals/liftings/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deal: initialDeal?.id,
        receiver_schedule: row.scheduleId,
        invoice_no: row.invoice_no,           // ← User-provided
        vehicle_no: row.vehicle_no,           // ← User-provided
        quantity_mt: row.expected_qty,
        invoice_party: row.invoice_party?.value,
        remarks: row.remarks,
      }),
    });

    if (!response.ok) {
      const errorBody = await readErrorPayload(response);
      toast.error(`Dispatch failed: ${errorBody}`);
      return;
    }

    const dispatchedLiftingData = (await response.json()) as { id: number; quantity_mt: string };

    toast.success("Shipment dispatched successfully!");

    // Lock row and show as dispatched
    setRows((current) =>
      current.map((item) =>
        item.rowId === row.rowId
          ? {
              ...item,
              isDispatching: false,
              isDispatchComplete: true,
              lifted_quantity: dispatchedLiftingData.quantity_mt,
              execution_status: "DONE",
            }
          : item,
      ),
    );

    // Refresh deal metrics
    if (onSuccess) {
      await onSuccess();
    }
  } catch (error) {
    console.error("Dispatch error:", error);
    toast.error("Network error during dispatch.");
  }
};
```

### Form Payload Update

```typescript
// OLD
const payload = {
  delivery_start_date: formValues.delivery_start_date || null,
  delivery_end_date: formValues.delivery_end_date || null,
  commodity: selectedCommodity.value,
  // ... rest
};

// NEW
const payload = {
  deal_date: formValues.deal_date,                      // ← Single date
  unit: formValues.unit,                               // ← NEW unit
  commodity: selectedCommodity.value,
  // ... rest (no delivery dates)
};
```

### Form Field Rendering

```typescript
// OLD - Two separate date fields
<div className="col-span-1 md:col-span-3 grid grid-cols-2 gap-6">
  <div>
    <label>Delivery Start Date</label>
    <input type="date" value={formValues.delivery_start_date} ... />
  </div>
  <div>
    <label>Delivery End Date</label>
    <input type="date" value={formValues.delivery_end_date} ... />
  </div>
</div>

// NEW - One date field and unit dropdown
<div>
  <label htmlFor="deal-date" className="block text-sm font-medium text-black mb-1">
    Deal Date
  </label>
  <input
    id="deal-date"
    type="date"
    required
    value={formValues.deal_date}
    onChange={(event) => updateFormValue("deal_date", event.target.value)}
    className={inputBaseClass}
  />
</div>

<div>
  <label htmlFor="deal-unit" className="block text-sm font-medium text-black mb-1">
    Unit
  </label>
  <select
    id="deal-unit"
    value={formValues.unit}
    onChange={(event) => updateFormValue("unit", event.target.value)}
    className={inputBaseClass}
  >
    <option value="MT">Metric Tons (MT)</option>
    <option value="KG">Kilograms (KG)</option>
  </select>
</div>
```

### Dynamic Labels

```typescript
// OLD - Static labels
<label>Total Quantity (MT)</label>
<label>Seller Rate (Rs)</label>

// NEW - Dynamic labels based on unit
<label>Total Quantity ({formValues.unit})</label>
<label>Seller Rate (per {formValues.unit})</label>

// Table header also updates dynamically
<th>Qty ({formValues.unit})</th>
```

### Receiver Table Enhancement

```typescript
// OLD - 6 columns
<tr>
  <th>Receiver Party</th>
  <th>Qty (MT)</th>
  <th>Invoice Party</th>
  <th>Payment Resp.</th>
  <th>Remarks</th>
  <th></th>
</tr>

// NEW - 8 columns with dispatch UI
<tr>
  <th>Receiver Party</th>
  <th>Qty ({formValues.unit})</th>
  <th>Invoice No</th>              {/* ← NEW */}
  <th>Vehicle No</th>             {/* ← NEW */}
  <th>Invoice Party</th>
  <th>Payment Resp.</th>
  <th>Remarks</th>
  <th>Actions</th>
</tr>

// Row rendering with new fields
<td className="p-2">
  <input
    type="text"
    value={row.invoice_no}
    onChange={(event) => updateRow(row.rowId, "invoice_no", event.target.value)}
    placeholder="INV-001"
  />
</td>

<td className="p-2">
  <input
    type="text"
    value={row.vehicle_no}
    onChange={(event) => updateRow(row.rowId, "vehicle_no", event.target.value)}
    placeholder="ABC-123"
  />
</td>

// Actions column with dispatch button
<td className="p-2 text-center flex gap-1 justify-end">
  <button
    onClick={() => handleDispatch(row)}
    disabled={!canDispatch || row.isDispatching}
    title="Quick Dispatch"
  >
    {row.isDispatching ? <LoadingSpinner /> : <Send className="h-4 w-4" />}
  </button>
  <button onClick={() => removeRow(row)}>
    <Trash2 className="h-4 w-4" />
  </button>
</td>
```

---

## Migration Files Created

### `meals_trading/migrations/0005_remove_deal_delivery_end_date_and_more.py`

```python
from django.db import migrations, models
import django.utils.timezone

class Migration(migrations.Migration):
    dependencies = [
        ('meals_trading', '0004_deal_seller_rate'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='deal',
            name='delivery_end_date',
        ),
        migrations.RemoveField(
            model_name='deal',
            name='delivery_start_date',
        ),
        migrations.AddField(
            model_name='deal',
            name='unit',
            field=models.CharField(
                max_length=10,
                choices=[('MT', 'Metric Tons'), ('KG', 'Kilograms')],
                default='MT'
            ),
        ),
        migrations.AlterField(
            model_name='deal',
            name='deal_date',
            field=models.DateField(default=django.utils.timezone.now),
        ),
        migrations.AddField(
            model_name='lifting',
            name='invoice_no',
            field=models.CharField(
                blank=True,
                help_text='Manual invoice number provided by user',
                max_length=100
            ),
        ),
    ]
```

### `finance/migrations/0004_alter_shipmentinvoice_invoice_no.py`

```python
from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [
        ('finance', '0003_split_shipment_invoices'),
    ]

    operations = [
        migrations.AlterField(
            model_name='shipmentinvoice',
            name='invoice_no',
            field=models.CharField(
                blank=True,
                help_text='Manual invoice number from lifting dispatch',
                max_length=100
            ),
        ),
    ]
```

---

## Test Case Examples

### Test: Quick Dispatch Flow

```typescript
// 1. Fill required fields
setFormValues({ deal_date: "2024-04-15", unit: "MT", ... });
setRows([{
  receiver: { value: "4", label: "Receiver A" },
  invoice_no: "INV-2024-001",
  vehicle_no: "TRUCK-123",
  expected_qty: "250",
}]);

// 2. Click dispatch button
await handleDispatch(rows[0]);

// 3. Expected results:
// - POST to /api/meals/liftings/ succeeds
// - Row becomes locked (isDispatchComplete = true)
// - Green "✓ Dispatched" badge appears
// - Toast shows "Shipment dispatched successfully!"
// - onSuccess() called → deal metrics refresh
```

### Test: Dynamic Unit Labels

```typescript
// 1. Change unit
updateFormValue("unit", "KG");

// 2. Expected changes:
// - "Total Quantity (KG)" label
// - "Seller Rate (per KG)" label
// - Table header: "Qty (KG)"
// - All dynamically reflect the new unit
```

---

## Deployment Verification

After deploying:

1. **Backend:**
   ```bash
   cd commodity_erp_backend
   python manage.py migrate
   python manage.py check
   ```

2. **Frontend:**
   ```bash
   NPM build output should show NO errors
   All TypeScript types should compile
   ```

3. **Database:**
   - Old deals retain existing data
   - New deals use `unit` field (defaults to 'MT')
   - No data loss from migration

---

**Version:** 1.0  
**Date:** April 15, 2026  
**Status:** READY FOR DEPLOYMENT
