# API Contract & Testing Guide

## API Endpoints

### 1. Create Deal
**Endpoint:** `POST /api/meals/deals/`

**Request Body:**
```json
{
  "deal_date": "2024-04-15",
  "unit": "MT",
  "commodity": 1,
  "total_qty": 1000.00,
  "seller_rate": 50.00,
  "seller": 2,
  "principal_buyer": 3,
  "commission_payer": "BOTH",
  "commission_basis": "PER_MT",
  "seller_side_rate": 1.50,
  "buyer_side_rate": 1.50,
  "commission_remarks": "Standard commission",
  "receiver_schedules": [
    {
      "receiver": 4,
      "expected_qty": 500.00,
      "invoice_party": 5,
      "payment_responsibility": "BUYER_PAYS",
      "remarks": "First batch"
    }
  ]
}
```

**Response (201 Created):**
```json
{
  "id": 1,
  "contract_id": "MD-2026-001",
  "deal_date": "2024-04-15",
  "unit": "MT",
  "commodity_id": 1,
  "commodity_name": "Wheat",
  "total_qty": 1000.00,
  "seller_rate": 50.00,
  "lifted_quantity": 0.00,
  "remaining_qty": 1000.00,
  "seller_id": 2,
  "seller_name": "Farmer John",
  "principal_buyer_id": 3,
  "buyer_name": "Buyer Corp",
  "commission_payer": "BOTH",
  "commission_basis": "PER_MT",
  "seller_side_rate": 1.50,
  "buyer_side_rate": 1.50,
  "commission_remarks": "Standard commission",
  "status": "OPEN",
  "execution_status": "PENDING",
  "receiver_schedules": [
    {
      "id": 10,
      "receiver_id": 4,
      "receiver_name": "Receiver A",
      "expected_qty": 500.00,
      "lifted_quantity": 0.00,
      "remaining_qty": 500.00,
      "execution_status": "PENDING",
      "invoice_party_id": 5,
      "invoice_party_name": "Invoice Party",
      "payment_responsibility": "BUYER_PAYS",
      "remarks": "First batch"
    }
  ],
  "created_at": "2024-04-15T10:30:00Z",
  "updated_at": "2024-04-15T10:30:00Z"
}
```

---

### 2. Update Deal
**Endpoint:** `PUT /api/meals/deals/{id}/`

**Behavior:**
- Can update `deal_date`, `unit`, all price/rate fields
- Can modify `receiver_schedules` (add/update/remove)
- Cannot reduce `total_qty` below `lifted_quantity`
- Cannot remove receivers with existing liftings

**Request Body:** Same structure as Create

---

### 3. Get Deals (List)
**Endpoint:** `GET /api/meals/deals/`

**Query Parameters:**
- None (standard DRF filtering available)

**Response (200 OK):**
```json
{
  "count": 5,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 1,
      "contract_id": "MD-2026-001",
      "deal_date": "2024-04-15",
      "unit": "MT",
      "commodity_id": 1,
      "commodity_name": "Wheat",
      "total_qty": 1000.00,
      "seller_rate": 50.00,
      "lifted_quantity": 250.00,
      "remaining_qty": 750.00,
      "seller_id": 2,
      "seller_name": "Farmer John",
      "principal_buyer_id": 3,
      "buyer_name": "Buyer Corp",
      "commission_payer": "BOTH",
      "commission_basis": "PER_MT",
      "seller_side_rate": 1.50,
      "buyer_side_rate": 1.50,
      "status": "PARTIAL",
      "execution_status": "PARTIAL",
      "receiver_schedules": [...]
    }
  ]
}
```

---

### 4. Get Deal Details
**Endpoint:** `GET /api/meals/deals/{id}/`

**Response:** Same as single deal object from list

---

### 5. Quick Dispatch ⭐ (NEW)
**Endpoint:** `POST /api/meals/liftings/`

**Request Body:**
```json
{
  "deal": 1,
  "receiver_schedule": 10,
  "invoice_no": "INV-2024-001",
  "vehicle_no": "TRUCK-ABC-123",
  "quantity_mt": 250.00,
  "invoice_party": 5,
  "remarks": "Quick dispatch from deal form"
}
```

**Response (201 Created):**
```json
{
  "id": 42,
  "deal": 1,
  "deal_contract_id": "MD-2026-001",
  "receiver_schedule": 10,
  "receiver_name": "Receiver A",
  "invoice_no": "INV-2024-001",
  "vehicle_no": "TRUCK-ABC-123",
  "quantity_mt": 250.00,
  "invoice_party": 5,
  "invoice_party_name": "Invoice Party",
  "dispatch_date": "2024-04-15",
  "remarks": "Quick dispatch from deal form",
  "created_at": "2024-04-15T10:35:00Z"
}
```

**Side Effects (Auto):**
1. Creates `Lifting` record with provided `invoice_no`
2. Calls `generate_shipment_invoices_for_lifting()`:
   - Creates `ShipmentInvoice` (buyer type)
   - Creates `ShipmentInvoice` (seller type) if applicable
   - Both invoices use `invoice_no` from lifting
3. Updates `Deal`:
   - `lifted_quantity` += 250.00
   - `status` = "PARTIAL" (if not yet closed)
   - `execution_status` updated
4. Updates `ReceiverSchedule`:
   - `lifted_quantity` += 250.00
   - `execution_status` updated

---

### 6. Get Liftings (List)
**Endpoint:** `GET /api/meals/liftings/`

**Response (200 OK):**
```json
{
  "count": 3,
  "results": [
    {
      "id": 42,
      "deal": 1,
      "deal_contract_id": "MD-2026-001",
      "receiver_schedule": 10,
      "receiver_name": "Receiver A",
      "invoice_no": "INV-2024-001",
      "vehicle_no": "TRUCK-ABC-123",
      "quantity_mt": 250.00,
      "invoice_party": 5,
      "invoice_party_name": "Invoice Party",
      "dispatch_date": "2024-04-15",
      "created_at": "2024-04-15T10:35:00Z"
    }
  ]
}
```

---

## Error Responses

### Missing Required Fields (Dispatch)
**Status:** 400 Bad Request

```json
{
  "invoice_no": ["This field is required."],
  "vehicle_no": ["This field is required."]
}
```

### Invalid Quantity (Exceeds Remaining)
**Status:** 400 Bad Request

```json
{
  "quantity_mt": ["Requested 300 exceeds remaining quantity 250."]
}
```

### Receiver Not in Deal
**Status:** 400 Bad Request

```json
{
  "receiver_schedule": ["Selected receiver does not belong to this deal."]
}
```

### Deal Not Found
**Status:** 404 Not Found

```json
{
  "detail": "Not found."
}
```

---

## Form Validation Rules

### Deal Form Validation (Frontend)

| Field | Rules | Error Message |
|-------|-------|---------------|
| Commodity | Required | "Please select commodity, seller, and principal buyer." |
| Seller | Required | "Please select commodity, seller, and principal buyer." |
| Principal Buyer | Required | "Please select commodity, seller, and principal buyer." |
| Total Qty | > 0 | "Total quantity must be greater than zero." |
| Total Qty | >= lifted_qty (on edit) | "Total quantity cannot be less than already lifted X MT." |
| Unit | MT or KG | Dropdown selection only |
| Deal Date | Valid date | HTML5 validation |

### Receiver Row Validation (Frontend)

| Field | Rules | Error Message |
|-------|-------|---------------|
| Receiver + Expected Qty | If one provided, other required | "Each receiver row must include both a receiver and an expected quantity." |
| Expected Qty | > 0 | Input type="number" prevents invalid |
| Expected Qty | >= lifted_qty (if row has liftings) | "Receiver allocation cannot be less than already lifted X MT." |

### Dispatch Button Activation (Frontend)

Enabled when ALL conditions met:
- Receiver party selected ✓
- Invoice No filled ✓
- Vehicle No filled ✓
- Expected Qty > 0 ✓
- Row NOT locked (lifted_qty = 0 AND isDispatchComplete = false) ✓

---

## Testing Scenario: Full Workflow

### Step 1: Create Deal with KG Unit

```sql
POST /api/meals/deals/
```

```json
{
  "deal_date": "2024-04-15",
  "unit": "KG",
  "commodity": 1,
  "total_qty": 100000,
  "seller_rate": 0.50,
  "seller": 10,
  "principal_buyer": 11,
  "commission_payer": "BOTH",
  "commission_basis": "PER_MT",
  "seller_side_rate": 1.50,
  "buyer_side_rate": 1.50,
  "receiver_schedules": [
    {
      "receiver": 12,
      "expected_qty": 50000,
      "invoice_party": 13,
      "payment_responsibility": "BUYER_PAYS"
    },
    {
      "receiver": 14,
      "expected_qty": 50000,
      "invoice_party": 15,
      "payment_responsibility": "BUYER_PAYS"
    }
  ]
}
```

**Expected Result:**
- ✅ Deal created with `unit: "KG"`
- ✅ Frontend displays "Total Quantity (KG)" and "Seller Rate (per KG)"
- ✅ Table header shows "Qty (KG)"
- ✅ Two receiver rows created

### Step 2: Frontend Quick Dispatch - Row 1

```json
POST /api/meals/liftings/
{
  "deal": 1,
  "receiver_schedule": 50,
  "invoice_no": "INV-2024-001",
  "vehicle_no": "TRUCK-KG-001",
  "quantity_mt": 25000,
  "invoice_party": 13
}
```

**Expected Result:**
- ✅ Lifting created successfully
- ✅ ShipmentInvoice created with `invoice_no: "INV-2024-001"`
- ✅ Deal.lifted_quantity = 25000
- ✅ Row 1 locked (disabled, "✓ Dispatched" badge)
- ✅ Toast: "Shipment dispatched successfully!"
- ✅ onSuccess() called → Deal metrics refresh
- ✅ Remaining Qty now shows: 75000 KG

### Step 3: Edit Deal (Verify Unit Persistence)

```json
PUT /api/meals/deals/1/
```

**Expected Result:**
- ✅ `unit: "KG"` persisted
- ✅ Frontend loads with unit="KG"
- ✅ All labels show KG
- ✅ Row 1 still locked (lifted_qty > 0)
- ✅ Row 2 editable

### Step 4: Quick Dispatch - Row 2

```json
POST /api/meals/liftings/
{
  "deal": 1,
  "receiver_schedule": 51,
  "invoice_no": "INV-2024-002",
  "vehicle_no": "TRUCK-KG-002",
  "quantity_mt": 25000,
  "invoice_party": 15
}
```

**Expected Result:**
- ✅ Lifting created
- ✅ ShipmentInvoice with `invoice_no: "INV-2024-002"`
- ✅ Row 2 locked
- ✅ Deal.lifted_quantity = 50000
- ✅ Deal.status = "CLOSED" (all qty dispatched)
- ✅ Deal.execution_status = "DONE"

### Step 5: Verify Global Dispatches Page

```
GET /api/meals/liftings/
```

**Expected Result:**
- ✅ Both liftings visible
- ✅ Lifting 1 has `invoice_no: "INV-2024-001"`
- ✅ Lifting 2 has `invoice_no: "INV-2024-002"`
- ✅ ShipmentInvoices page shows all 4 invoices (2 per lifting)
- ✅ All invoices properly linked to liftings

---

## Testing Checklist

### Backend Tests

- [ ] **Migration Test**
  - [ ] `makemigrations` produces clean migrations
  - [ ] `migrate` applies without errors
  - [ ] Database schema correct (`deal.unit` present, delivery dates gone)
  - [ ] `lifting.invoice_no` added
  - [ ] `shipmentinvoice.invoice_no` no longer unique

- [ ] **Deal Create with Unit**
  - [ ] POST to `/api/meals/deals/` with `unit: "KG"` succeeds
  - [ ] Response includes `unit: "KG"`
  - [ ] Unit defaults to "MT" when not provided

- [ ] **Deal Edit - Unit Persistence**
  - [ ] PUT `/api/meals/deals/{id}/` preserves unit
  - [ ] Changing unit to different value works
  - [ ] Unit mismatch with quantity doesn't cause errors

- [ ] **Quick Dispatch - Valid Flow**
  - [ ] POST `/api/meals/liftings/` with all fields succeeds
  - [ ] `invoice_no` saved to Lifting table
  - [ ] ShipmentInvoices created with that `invoice_no`
  - [ ] Deal.lifted_quantity incremented correctly
  - [ ] ReceiverSchedule.lifted_quantity incremented

- [ ] **Quick Dispatch - Missing Invoice No**
  - [ ] POST `/api/meals/liftings/` without `invoice_no` fails
  - [ ] Error message clear

- [ ] **Invoice Generation with Manual No**
  - [ ] Invoice uses provided `invoice_no` (not auto-generated)
  - [ ] Both buyer and seller invoices have same `invoice_no`
  - [ ] Commission calculated correctly

- [ ] **Backward Compatibility**
  - [ ] Old deals without unit still work
  - [ ] Old dispatches (if any) still visible
  - [ ] Existing receiver schedules not affected

### Frontend Tests

- [ ] **Form Initialization**
  - [ ] Create Deal form loads with `unit: "MT"` default
  - [ ] Deal Date field shows today's date
  - [ ] No delivery date fields appear

- [ ] **Unit Dropdown Changes Labels**
  - [ ] Select "MT" → Labels: "Total Quantity (MT)", "Seller Rate (per MT)"
  - [ ] Select "KG" → Labels: "Total Quantity (KG)", "Seller Rate (per KG)"
  - [ ] Table header updates: "Qty (MT)" or "Qty (KG)"

- [ ] **Receiver Row New Fields**
  - [ ] Invoice No field present and editable
  - [ ] Vehicle No field present and editable
  - [ ] Send button appears next to rows

- [ ] **Dispatch Button Logic**
  - [ ] Disabled until all 4 fields (receiver, invoice_no, vehicle_no, qty) filled
  - [ ] Enabled when requirements met
  - [ ] Click triggers dispatch
  - [ ] Shows loading spinner during request
  - [ ] Cannot click twice (button disabled during request)

- [ ] **Dispatch Success Flow**
  - [ ] Toast shows "Shipment dispatched successfully!"
  - [ ] Row locks (all inputs disabled)
  - [ ] Green "✓ Dispatched" badge appears
  - [ ] Remove button hidden
  - [ ] Deal metrics refresh
  - [ ] Remaining Qty updates on screen

- [ ] **Dispatch Error Flow**
  - [ ] Network error shows toast
  - [ ] Form error from backend shows error message
  - [ ] Button re-enabled for retry
  - [ ] Row fields not locked if failed

- [ ] **Edit Existing Deal**
  - [ ] Loads with unit from backend
  - [ ] Deal date populated
  - [ ] Receiver rows with lifted_qty > 0 show locked state
  - [ ] Locked rows show lifted quantity, unit
  - [ ] Cannot remove row with liftings
  - [ ] Can add new empty rows

- [ ] **Form Submission (Deal Save)**
  - [ ] Validates required fields
  - [ ] Sends `deal_date`, `unit` in payload (not delivery dates)
  - [ ] Create and Edit both work
  - [ ] Receiver schedules saved correctly

- [ ] **Unit Symbol in Messages**
  - [ ] Validation messages: "Already lifted: 25.00 KG"
  - [ ] Not hardcoded to MT

---

## Regression Testing (Existing Features)

- [ ] **Commission Config**
  - [ ] Commission rates (seller_side_rate, buyer_side_rate) save/load
  - [ ] Commission basis selection works (PER_MT, PERCENTAGE, FIXED)
  - [ ] Commission payer selection works (BUYER, SELLER, BOTH)
  - [ ] Commission remarks text field works

- [ ] **Invoice Party Selection**
  - [ ] Dropdown populates from master data
  - [ ] Can create new invoice party
  - [ ] Selected party persists

- [ ] **Payment Responsibility**
  - [ ] "Buyer Pays" and "Receiver Pays" options work
  - [ ] Selection persists across edit

- [ ] **Deal Status Tracking**
  - [ ] Status transitions: OPEN → PARTIAL → CLOSED
  - [ ] Execution status updates (PENDING → PARTIAL → DONE)

- [ ] **Global Dispatches/Invoices Page**
  - [ ] Shows new quick dispatches
  - [ ] Invoices linked correctly to liftings
  - [ ] Commission calculations correct

---

## Performance Notes

- Quick dispatch is instant (< 2 sec from click to toast)
- Deal metrics refresh via `onSuccess()` (network dependent)
- No N+1 queries in lifting creation (uses `select_for_update`)
- Invoice generation is atomic

---

## Known Limitations & Edge Cases

1. **Unit Changes After Dispatch:** If user changes unit after dispatching, display metrics may be confusing. Document: Always set unit before dispatching.

2. **Concurrent Dispatches:** Row locking prevents double-dispatch from same row, but rapid clicks on different rows could race. Backend transaction handles this safely.

3. **Mobile UI:** Table with 8 columns may overflow on small screens. Consider responsive table design in future.

---

**Test Date:** April 15, 2026  
**Environment:** Development  
**Status:** Ready for QA Review
