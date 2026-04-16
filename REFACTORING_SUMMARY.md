# Deal Form Progressive Flow & Russian Doll Table Implementation

## Overview
This refactoring restructures the Deal management workflow from a single-save form to a **progressive 3-stage save system** with **inline dispatch modal** and **expandable receiver table** on the main Deals page.

---

## Part 1: Progressive Deal Form Flow (CreateDealModal.tsx)

### Architecture Changes

The form is now split into **3 independent sections** with progressive unlocking:

#### **Stage 1: Deal Details** (Initial)
```
User fills: Commodity, Unit, Total Qty, Seller Rate, Principal Amount (calculated), Seller, Buyer, Deal Date
Action: [Save Deal & Continue]
Result: POST /api/meals/deals/ → Returns deal_id
State: savedDealId is set, savingStage → "commission"
```

**Key Features:**
- Commodity selector (full width)
- Unit dropdown (MT/KG) affects Qty and Rate labels  
- Total Quantity input
- Seller Rate input
- **Principal Amount**: Auto-calculated read-only field (Total Qty × Seller Rate)
- Seller & Buyer CreatableSelect
- Deal Date picker
- All fields disabled after save
- Section highlighted with indigo background until saved

#### **Stage 2: Commission Config** (Unlocked after Stage 1)
```
User fills: Commission Payer, Commission Basis, Seller Rate, Buyer Rate, Remarks
Action: [Save Commission & Continue]
Result: PATCH /api/meals/deals/{id}/ → Updates commission config
State: savingStage → "receivers"
```

**Key Features:**
- Commission Payer dropdown (Both/Seller/Buyer)
- Commission Basis dropdown (Per MT/Percentage/Fixed)
- Seller-side and Buyer-side rate inputs
- Commission Remarks textarea
- All fields disabled after save
- Section greyed out (opacity-50) until Commission unlocked
- All fields greyed out after save

#### **Stage 3: Receiver/Shipments** (Unlocked after Stage 2)
```
User fills: Receiver, Quantity, Invoice No, Vehicle No, Invoice Party (per row)
Actions: 
  - [Dispatch] → Opens prefilled RecordLiftingModal
  - [Payment] → Toast placeholder (feature under development)
  - [Delete Row] → Removes receiver
  - [+ Add Row] → Adds empty receiver row
```

**Key Features:**
- Table with columns: Receiver | Qty | Invoice No | Vehicle No | Invoice Party | Actions
- **REMOVED**: Payment Responsibility and Remarks columns (simplified)
- Inline [Dispatch] button triggers RecordLiftingModal with prefill data
- Row locks after dispatch (shows "✓ Dispatched" badge)
- Cumulative Principal Amount displayed below table (sum of receiver qty × seller rate)

### State Management

```typescript
// Progressive save tracking
const [savingStage, setSavingStage] = useState<"details" | "commission" | "receivers">("details");
const [savedDealId, setSavedDealId] = useState<number | null>(null);

// Dispatch modal
const [showDispatchModal, setShowDispatchModal] = useState(false);
const [selectedRowForDispatch, setSelectedRowForDispatch] = useState<ReceiverRow | null>(null);
```

### Form Disabled States

| Section | Condition | Disabled |
|---------|-----------|----------|
| Deal Details | After Stage 1 save | ✓ Yes (bg-gray-100) |
| Commission | Before Stage 1 save | ✓ Yes (opacity-50 pointer-events-none) |
| Commission | After Stage 2 save | ✓ Yes (bg-gray-100) |
| Receivers | Before Stage 2 save | ✓ Yes (opacity-50 pointer-events-none) |

---

## Part 2: Unified Dispatch Modal Integration

### RecordLiftingModal (Unchanged - Already Supported)

The modal already has full `prefillData` support:

```typescript
interface prefillData {
  dealId: number;
  receiverScheduleId: number | null;
  invoiceNo: string;
  vehicleNo: string;
  quantity: string;
  receiverPartyId?: number;
}
```

### Prefill Behavior

When `prefillData` is provided:
1. **Deal selector hidden** → Shows blue info box with "Deal: ABC-123 | Receiver: John's Farm"
2. **Receiver selector hidden** → Already selected from prefillData
3. **Capacity card hidden** → Simplified UI for quick dispatch
4. **Remarks field hidden** → User only reviews and confirms
5. **All fields pre-populated** with row data
6. User clicks **[Post Dispatch & Invoice]** to confirm

### CreateDealModal Integration

The modal is rendered conditionally at the bottom of the form when dispatch is initiated:

```typescript
{showDispatchModal && selectedRowForDispatch && savedDealId && (
  <RecordLiftingModal
    prefillData={{
      dealId: savedDealId,
      receiverScheduleId: selectedRowForDispatch.scheduleId,
      invoiceNo: selectedRowForDispatch.invoice_no,
      vehicleNo: selectedRowForDispatch.vehicle_no,
      quantity: selectedRowForDispatch.expected_qty,
      receiverPartyId: selectedRowForDispatch.receiver?.value 
        ? parseInt(selectedRowForDispatch.receiver.value) 
        : undefined,
    }}
    onClose={() => { /* close modal */ }}
    onSuccess={async () => {
      // Lock row locally, refresh deal data
    }}
  />
)}
```

---

## Part 3: Russian Doll Expandable Table (deals/page.tsx)

### Main Deals Table Enhancement

#### **New Column: Expand/Collapse Chevron**
- First column now has ChevronRight/ChevronDown icons
- Click to toggle expanded row showing receiver details
- Visual feedback: chevron rotates, color changes on hover

#### **Expandable Receiver Row** 
When expanded (bg-slate-50), displays nested table:

```
Nested Table Columns:
  1. Receiver Name
  2. Allocated (MT)
  3. Lifted (MT)
  4. Remaining (MT) 
  5. Invoice No (code block or —)
  6. Dispatch Status (badge)
  7. Payment Status (badge)
```

### Status Badge Styling

```
DONE → ✓ Dispatched (green)
PARTIAL → ⊙ Partial (amber)
PENDING → ⊘ Pending (slate)
```

### State Management

```typescript
const [expandedDeals, setExpandedDeals] = useState<Set<number>>(new Set());

const toggleExpandDeal = (dealId: number) => {
  setExpandedDeals((current) => {
    const newSet = new Set(current);
    newSet.has(dealId) ? newSet.delete(dealId) : newSet.add(dealId);
    return newSet;
  });
};
```

---

## Key Behavioral Changes

### For Deal Creation (New Deal)

**Before:**
- User fills entire form simultaneously
- Single [Save Deal Workflow] button
- Cannot dispatch until all saved

**After:**
- Progressive 3-stage unlock system
- Separate buttons for each stage
- Can dispatch immediately after Commission saved
- Better UX with clear progression indicators

### For Deal Editing

- Opens directly to Stage 3 (Receivers)
- Deal Details and Commission shown read-only
- Can immediately add new receivers and dispatch

---

## Files Modified

1. **CreateDealModal.tsx**
   - Restructured to 3-stage progressive flow
   - Added savingStage and savedDealId state
   - Integrated RecordLiftingModal for inline dispatch
   - Separated stage-specific save handlers

2. **page.tsx (Deals)**
   - Added expandedDeals state (Set<number>)
   - Imported ChevronRight and ChevronDown icons
   - Added expand/collapse chevron in first column
   - Nested receiver table with status badges

3. **types.ts**
   - Added optional fields to DealReceiverSchedule:
     - `invoice_no?: string | null`
     - `payment_status?: string | null`

---

## Testing Checklist

- [ ] Create Deal: Save details → Save commission → Add receivers → Dispatch
- [ ] Dispatch Inline: Fill fields → Click Dispatch → Modal opens prefilled → Post invoice
- [ ] Edit Deal: Open existing deal → Can add/dispatch receivers
- [ ] Russian Doll Table: Click chevron → Receivers expand → Status badges display
- [ ] Error Handling: Invalid inputs → Toast errors
- [ ] Mobile Responsive: All sections responsive on mobile
- [ ] Backend Sync: Dispatches create Lifting + ShipmentInvoice records

---

## Migration Notes

- **No Breaking Changes**: Backward compatible with existing deals
- **Backup Files**: `CreateDealModal.backup.tsx`, `page.backup.tsx` saved
- **Zero Data Loss**: All existing deals and commission configs preserved
- **PATCH-Safe**: Commission PATCH only updates new fields

This implementation delivers a modern, progressive deal workflow with seamless inline dispatch and comprehensive receiver tracking via Russian Doll expandable tables.
