"use client";

import { useEffect, useState } from "react";
import { Edit3, Plus, Trash2, X, Send, CreditCard, DollarSign } from "lucide-react";
import CreatableSelect from "react-select/creatable";
import type { SingleValue, StylesConfig } from "react-select";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";

import { readErrorPayload } from "@/lib/api";
import RecordLiftingModal from "@/app/(routes)/liftings/components/RecordLiftingModal";

import type { DealRecord } from "../types";

interface Option {
  value: string;
  label: string;
}

interface MasterDataItem {
  id: number;
  name: string;
}

interface ReceiverRow {
  rowId: string;
  scheduleId: number | null;
  receiver: Option | null;
  expected_qty: string;
  lifted_quantity: string;
  execution_status: string;
  invoice_no: string;
  vehicle_no: string;
  invoice_party: Option | null;
  payment_responsibility: string;
  remarks: string;
  isDispatching?: boolean;
  isDispatchComplete?: boolean;
}

interface DealFormState {
  deal_date: string;
  total_qty: string;
  seller_rate: string;
  unit: string;
  commission_payer: string;
  commission_basis: string;
  seller_side_rate: string;
  buyer_side_rate: string;
  commission_remarks: string;
}

interface CreateDealModalProps {
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
  mode?: "create" | "edit";
  initialDeal?: DealRecord | null;
}

const customSelectStyles: StylesConfig<Option, false> = {
  control: (base, state) => ({
    ...base,
    boxShadow: "none",
    borderColor: state.isFocused ? "#6366f1" : "#d1d5db",
    "&:hover": {
      borderColor: state.isFocused ? "#6366f1" : "#9ca3af",
    },
    borderRadius: "0.375rem",
    minHeight: "38px",
    fontSize: "0.875rem",
  }),
  singleValue: (base) => ({
    ...base,
    color: "#111827",
  }),
  option: (base, state) => ({
    ...base,
    color: "#111827",
    backgroundColor: state.isFocused ? "#f3f4f6" : state.isSelected ? "#e5e7eb" : "#ffffff",
  }),
  input: (base) => ({
    ...base,
    color: "#111827",
  }),
  menuList: (base) => ({ ...base, fontSize: "0.875rem" }),
};

const createRowId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const createEmptyReceiverRow = (): ReceiverRow => ({
  rowId: createRowId(),
  scheduleId: null,
  receiver: null,
  expected_qty: "",
  lifted_quantity: "0.00",
  execution_status: "PENDING",
  invoice_no: "",
  vehicle_no: "",
  invoice_party: null,
  payment_responsibility: "BUYER_PAYS",
  remarks: "",
  isDispatching: false,
  isDispatchComplete: false,
});

const defaultFormState: DealFormState = {
  deal_date: new Date().toISOString().split("T")[0],
  total_qty: "",
  seller_rate: "",
  unit: "MT",
  commission_payer: "BOTH",
  commission_basis: "PER_MT",
  seller_side_rate: "0.00",
  buyer_side_rate: "0.00",
  commission_remarks: "",
};

const toInputValue = (value: string | number | null | undefined) =>
  value === null || value === undefined ? "" : String(value);

const toNumber = (value: string | number | null | undefined) =>
  Number.parseFloat(String(value ?? 0)) || 0;

const formatMetric = (value: string | number | null | undefined) =>
  toNumber(value).toFixed(2);

const findOrCreateOption = (
  options: Option[],
  value: string | number | null | undefined,
  fallbackLabel: string,
) => {
  const optionValue = String(value ?? "");
  return options.find((option) => option.value === optionValue) ?? {
    value: optionValue,
    label: fallbackLabel,
  };
};

export default function CreateDealModal({
  onClose,
  onSuccess,
  mode = "create",
  initialDeal = null,
}: CreateDealModalProps) {
  const isEditMode = mode === "edit" && initialDeal !== null;

  const [submitting, setSubmitting] = useState(false);
  const [loadingContext, setLoadingContext] = useState(true);
  const [commodities, setCommodities] = useState<Option[]>([]);
  const [sellers, setSellers] = useState<Option[]>([]);
  const [buyers, setBuyers] = useState<Option[]>([]);
  const [receivers, setReceivers] = useState<Option[]>([]);
  const [invoiceParties, setInvoiceParties] = useState<Option[]>([]);
  const [selectedCommodity, setSelectedCommodity] = useState<Option | null>(null);
  const [selectedSeller, setSelectedSeller] = useState<Option | null>(null);
  const [selectedBuyer, setSelectedBuyer] = useState<Option | null>(null);
  const [formValues, setFormValues] = useState<DealFormState>(defaultFormState);
  const [rows, setRows] = useState<ReceiverRow[]>([createEmptyReceiverRow()]);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [selectedRowForDispatch, setSelectedRowForDispatch] = useState<ReceiverRow | null>(null);
  
  const router = useRouter();

  useEffect(() => {
    const fetchMasterData = async () => {
      try {
        const [commodityResponse, sellerResponse, buyerResponse, receiverResponse, invoicePartyResponse] =
          await Promise.all([
            fetch("http://localhost:8000/api/meals/master-data/commodities/", {
              cache: "no-store",
            }),
            fetch("http://localhost:8000/api/meals/master-data/parties/?type=SELLER", {
              cache: "no-store",
            }),
            fetch("http://localhost:8000/api/meals/master-data/parties/?type=BUYER", {
              cache: "no-store",
            }),
            fetch("http://localhost:8000/api/meals/master-data/parties/?type=RECEIVER", {
              cache: "no-store",
            }),
            fetch("http://localhost:8000/api/meals/master-data/parties/?type=INVOICE_PARTY", {
              cache: "no-store",
            }),
          ]);

        for (const response of [
          commodityResponse,
          sellerResponse,
          buyerResponse,
          receiverResponse,
          invoicePartyResponse,
        ]) {
          if (!response.ok) {
            const errorBody = await readErrorPayload(response);
            throw new Error(errorBody);
          }
        }

        const [commodityData, sellerData, buyerData, receiverData, invoicePartyData] =
          (await Promise.all([
            commodityResponse.json(),
            sellerResponse.json(),
            buyerResponse.json(),
            receiverResponse.json(),
            invoicePartyResponse.json(),
          ])) as [
            MasterDataItem[],
            MasterDataItem[],
            MasterDataItem[],
            MasterDataItem[],
            MasterDataItem[],
          ];

        const commodityOptions = commodityData.map((item) => ({
          value: String(item.id),
          label: item.name,
        }));
        const sellerOptions = sellerData.map((item) => ({
          value: String(item.id),
          label: item.name,
        }));
        const buyerOptions = buyerData.map((item) => ({
          value: String(item.id),
          label: item.name,
        }));
        const receiverOptions = receiverData.map((item) => ({
          value: String(item.id),
          label: item.name,
        }));
        const invoiceOptions = invoicePartyData.map((item) => ({
          value: String(item.id),
          label: item.name,
        }));

        setCommodities(commodityOptions);
        setSellers(sellerOptions);
        setBuyers(buyerOptions);
        setReceivers(receiverOptions);
        setInvoiceParties(invoiceOptions);

        if (initialDeal) {
          setSelectedCommodity(
            findOrCreateOption(
              commodityOptions,
              initialDeal.commodity_id,
              initialDeal.commodity_name,
            ),
          );
          setSelectedSeller(
            findOrCreateOption(sellerOptions, initialDeal.seller_id, initialDeal.seller_name),
          );
          setSelectedBuyer(
            findOrCreateOption(
              buyerOptions,
              initialDeal.principal_buyer_id,
              initialDeal.buyer_name,
            ),
          );
          setFormValues({
            deal_date: initialDeal.deal_date ?? new Date().toISOString().split("T")[0],
            total_qty: toInputValue(initialDeal.total_qty),
            seller_rate: toInputValue(initialDeal.seller_rate),
            unit: initialDeal.unit ?? "MT",
            commission_payer: initialDeal.commission_payer,
            commission_basis: initialDeal.commission_basis,
            seller_side_rate: toInputValue(initialDeal.seller_side_rate),
            buyer_side_rate: toInputValue(initialDeal.buyer_side_rate),
            commission_remarks: initialDeal.commission_remarks ?? "",
          });
          setRows(
            initialDeal.receiver_schedules.length > 0
              ? initialDeal.receiver_schedules.map((schedule) => ({
                  rowId: createRowId(),
                  scheduleId: schedule.id,
                  receiver: findOrCreateOption(
                    receiverOptions,
                    schedule.receiver_id,
                    schedule.receiver_name,
                  ),
                  expected_qty: toInputValue(schedule.expected_qty),
                  lifted_quantity: toInputValue(schedule.lifted_quantity),
                  execution_status: schedule.execution_status,
                  invoice_no: "",
                  vehicle_no: "",
                  invoice_party: schedule.invoice_party_id
                    ? findOrCreateOption(
                        invoiceOptions,
                        schedule.invoice_party_id,
                        schedule.invoice_party_name ?? "Invoice Party",
                      )
                    : null,
                  payment_responsibility: schedule.payment_responsibility,
                  remarks: schedule.remarks ?? "",
                  isDispatching: false,
                  isDispatchComplete: false,
                }))
              : [createEmptyReceiverRow()],
          );
        }
      } catch (error) {
        console.error("Failed to fetch deal form context:", error);
        toast.error("Failed to load deal form context.");
      } finally {
        setLoadingContext(false);
      }
    };

    void fetchMasterData();
  }, [initialDeal]);

  const updateFormValue = (field: keyof DealFormState, value: string) => {
    setFormValues((current) => ({ ...current, [field]: value }));
  };

  const updateRow = (rowId: string, field: keyof ReceiverRow, value: ReceiverRow[keyof ReceiverRow]) => {
    setRows((current) =>
      current.map((row) => (row.rowId === rowId ? { ...row, [field]: value } : row)),
    );
  };

  const addRow = () => {
    setRows((current) => [...current, createEmptyReceiverRow()]);
  };

  const removeRow = (row: ReceiverRow) => {
    if (toNumber(row.lifted_quantity) > 0) {
      toast.error("You cannot remove a receiver row that already has liftings.");
      return;
    }
    setRows((current) => current.filter((item) => item.rowId !== row.rowId));
  };

  const handleDispatch = (row: ReceiverRow) => {
    if (!row.receiver) {
      toast.error("Please select a receiver for this row.");
      return;
    }
    if (!row.invoice_no) {
      toast.error("Please enter an invoice number.");
      return;
    }
    if (!row.vehicle_no) {
      toast.error("Please enter a vehicle number.");
      return;
    }
    if (toNumber(row.expected_qty) <= 0) {
      toast.error("Quantity must be greater than zero.");
      return;
    }

    // Open dispatch modal with prefilled data
    setSelectedRowForDispatch(row);
    setShowDispatchModal(true);
  };

  const calculateCumulativePrincipalAmount = (): number => {
    const sellerRateValue = toNumber(formValues.seller_rate);
    return rows.reduce((total, row) => {
      const qtyValue = toNumber(row.expected_qty);
      return total + qtyValue * sellerRateValue;
    }, 0);
  };

  const handleRecordPayment = (row: ReceiverRow) => {
    if (!row.receiver) {
      toast.error("Please select a receiver for this row.");
      return;
    }
    // Payment flow coming soon - for now just show a toast
    toast.loading("Payment recording flow coming soon. Feature under development.");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedCommodity || !selectedSeller || !selectedBuyer) {
      toast.error("Please select commodity, seller, and principal buyer.");
      return;
    }

    const totalQtyValue = toNumber(formValues.total_qty);
    const totalLifted = toNumber(initialDeal?.lifted_quantity);
    if (totalQtyValue <= 0) {
      toast.error("Total quantity must be greater than zero.");
      return;
    }
    if (isEditMode && totalQtyValue < totalLifted) {
      toast.error(`Total quantity cannot be less than already lifted ${totalLifted.toFixed(2)} MT.`);
      return;
    }

    const activeRows = rows.filter((row) => row.receiver || row.expected_qty !== "");
    const invalidRow = activeRows.find(
      (row) =>
        (!row.receiver && row.expected_qty !== "") ||
        (row.receiver && row.expected_qty === "") ||
        toNumber(row.expected_qty) <= 0 ||
        toNumber(row.expected_qty) < toNumber(row.lifted_quantity),
    );

    if (invalidRow) {
      if (!invalidRow.receiver || invalidRow.expected_qty === "") {
        toast.error("Each receiver row must include both a receiver and an expected quantity.");
      } else {
        toast.error(
          `Receiver allocation cannot be less than already lifted ${formatMetric(
            invalidRow.lifted_quantity,
          )} MT.`,
        );
      }
      return;
    }

    setSubmitting(true);

    const payload = {
      deal_date: formValues.deal_date,
      unit: formValues.unit,
      commodity: selectedCommodity.value,
      total_qty: formValues.total_qty,
      seller_rate: formValues.seller_rate || "0.00",
      seller: selectedSeller.value,
      principal_buyer: selectedBuyer.value,
      commission_payer: formValues.commission_payer,
      commission_basis: formValues.commission_basis,
      seller_side_rate: formValues.seller_side_rate || "0.00",
      buyer_side_rate: formValues.buyer_side_rate || "0.00",
      commission_remarks: formValues.commission_remarks,
      receiver_schedules: activeRows.map((row) => ({
        ...(row.scheduleId ? { id: row.scheduleId } : {}),
        receiver: row.receiver?.value,
        expected_qty: row.expected_qty,
        invoice_party: row.invoice_party?.value ?? null,
        payment_responsibility: row.payment_responsibility,
        remarks: row.remarks,
      })),
    };

    try {
      const endpoint = isEditMode
        ? `http://localhost:8000/api/meals/deals/${initialDeal.id}/`
        : "http://localhost:8000/api/meals/deals/";
      const response = await fetch(endpoint, {
        method: isEditMode ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorBody = await readErrorPayload(response);
        console.error(`Deal ${isEditMode ? "update" : "create"} API error:`, response.status, errorBody);
        toast.error(errorBody);
        return;
      }

      toast.success(isEditMode ? "Deal updated successfully." : "Deal created successfully.");
      await onSuccess();
    } catch (error) {
      console.error(error);
      toast.error(`Network error ${isEditMode ? "updating" : "saving"} deal.`);
    } finally {
      setSubmitting(false);
    }
  };

  const inputBaseClass =
    "w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500";
  const tableInputClass =
    "w-full rounded border-gray-300 border px-2 py-1.5 text-gray-900 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500";

  const totalLifted = toNumber(initialDeal?.lifted_quantity);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 transition-opacity">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
          <div className="flex items-center gap-3">
            {isEditMode ? <Edit3 className="h-5 w-5 text-indigo-600" /> : null}
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                {isEditMode ? "Edit Deal" : "Create New Deal"}
              </h2>
              <p className="text-sm text-gray-500">
                {isEditMode
                  ? `Updating ${initialDeal?.contract_id ?? "deal"} safely with lifted history intact.`
                  : "Create a back-to-back deal workflow."}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            title="Close modal"
            className="text-gray-400 hover:text-gray-600 rounded-lg p-1 hover:bg-gray-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form id="deal-form" onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-6 space-y-8">
          <section>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-700 mb-4 border-b pb-2">
              Deal Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Row 1: Commodity (full width) */}
              <div className="col-span-1 md:col-span-3 relative z-40">
                <label htmlFor="deal-commodity" className="block text-sm font-medium text-black mb-1">
                  Commodity
                </label>
                <CreatableSelect
                  inputId="deal-commodity"
                  aria-label="Commodity"
                  isClearable
                  isDisabled={loadingContext}
                  options={commodities}
                  styles={customSelectStyles}
                  value={selectedCommodity}
                  onChange={(value) => setSelectedCommodity(value as SingleValue<Option>)}
                  placeholder="Select or type..."
                />
              </div>

              {/* Row 2: Unit, Total Qty, Seller Rate */}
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

              <div>
                <label htmlFor="deal-total-quantity" className="block text-sm font-medium text-black mb-1">
                  Total Qty ({formValues.unit})
                </label>
                <input
                  id="deal-total-quantity"
                  required
                  name="total_qty"
                  type="number"
                  min={isEditMode && totalLifted > 0 ? totalLifted : undefined}
                  step="0.01"
                  value={formValues.total_qty}
                  onChange={(event) => updateFormValue("total_qty", event.target.value)}
                  placeholder="0.00"
                  className={inputBaseClass}
                />
                {isEditMode && totalLifted > 0 ? (
                  <p className="mt-2 text-xs text-gray-500">
                    Already lifted: {totalLifted.toFixed(2)} {formValues.unit}. Total quantity cannot go below this.
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="deal-seller-rate" className="block text-sm font-medium text-black mb-1">
                  Seller Rate (per {formValues.unit})
                </label>
                <input
                  id="deal-seller-rate"
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={formValues.seller_rate}
                  onChange={(event) => updateFormValue("seller_rate", event.target.value)}
                  placeholder="0.00"
                  className={inputBaseClass}
                />
              </div>

              {/* Row 3: Principal Amount (new calculated field), Seller, Principal Buyer */}
              <div>
                <label htmlFor="deal-principal-amount" className="block text-sm font-medium text-black mb-1">
                  Principal Amount
                </label>
                <div className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-gray-50 text-gray-700 cursor-default flex items-center">
                  {(toNumber(formValues.total_qty) * toNumber(formValues.seller_rate)).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  Auto-calculated: Total Qty × Seller Rate
                </p>
              </div>

              <div className="relative z-30">
                <label htmlFor="deal-seller" className="block text-sm font-medium text-black mb-1">
                  Seller (Supplier)
                </label>
                <CreatableSelect
                  inputId="deal-seller"
                  aria-label="Seller"
                  isClearable
                  isDisabled={loadingContext}
                  options={sellers}
                  styles={customSelectStyles}
                  value={selectedSeller}
                  onChange={(value) => setSelectedSeller(value as SingleValue<Option>)}
                  placeholder="Select or type..."
                />
              </div>

              <div className="relative z-30">
                <label htmlFor="deal-principal-buyer" className="block text-sm font-medium text-black mb-1">
                  Principal Buyer
                </label>
                <CreatableSelect
                  inputId="deal-principal-buyer"
                  aria-label="Principal buyer"
                  isClearable
                  isDisabled={loadingContext}
                  options={buyers}
                  styles={customSelectStyles}
                  value={selectedBuyer}
                  onChange={(value) => setSelectedBuyer(value as SingleValue<Option>)}
                  placeholder="Select or type..."
                />
              </div>

              {/* Row 4: Deal Date (narrower width) */}
              <div className="relative z-10">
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
            </div>
          </section>

          <section className="relative z-20">
            <div className="flex items-center justify-between mb-4 border-b pb-2">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-700">
                Receiver / Shipments
              </h3>
              <button
                type="button"
                onClick={addRow}
                className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                <Plus className="h-4 w-4" /> Add Row
              </button>
            </div>

            <div className="overflow-visible border border-gray-200 rounded-lg">
              <table className="w-full text-sm text-left relative overflow-visible">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-2 font-medium text-gray-600 w-48">Receiver Party</th>
                    <th className="px-4 py-2 font-medium text-gray-600 w-32">Qty ({formValues.unit})</th>
                    <th className="px-4 py-2 font-medium text-gray-600 w-40">Invoice No</th>
                    <th className="px-4 py-2 font-medium text-gray-600 w-40">Vehicle No</th>
                    <th className="px-4 py-2 font-medium text-gray-600 w-40">Invoice Party</th>
                    <th className="px-4 py-2 font-medium w-32"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 overflow-visible">
                  {rows.map((row) => {
                    const liftedQty = toNumber(row.lifted_quantity);
                    const rowLocked = liftedQty > 0 || row.isDispatchComplete;
                    const canDispatch = row.receiver && row.invoice_no && row.vehicle_no && toNumber(row.expected_qty) > 0 && !rowLocked && !row.isDispatching;

                    return (
                      <tr key={row.rowId} className={rowLocked ? "bg-gray-50" : ""}>
                        <td className="p-2">
                          <CreatableSelect
                            aria-label="Receiver party"
                            isClearable
                            isDisabled={loadingContext || rowLocked}
                            styles={customSelectStyles}
                            options={receivers}
                            value={row.receiver}
                            onChange={(value) =>
                              updateRow(row.rowId, "receiver", value as SingleValue<Option>)
                            }
                            placeholder="Select..."
                          />
                        </td>
                        <td className="p-2">
                          <input
                            required
                            type="number"
                            aria-label="Receiver quantity"
                            min={rowLocked ? liftedQty : undefined}
                            step="0.01"
                            disabled={rowLocked}
                            value={row.expected_qty}
                            onChange={(event) =>
                              updateRow(row.rowId, "expected_qty", event.target.value)
                            }
                            className={tableInputClass}
                            placeholder="0.00"
                          />
                          {rowLocked ? (
                            <p className="mt-1 text-[11px] text-gray-500">
                              Dispatched {liftedQty.toFixed(2)} {formValues.unit}
                            </p>
                          ) : null}
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            aria-label="Invoice number"
                            disabled={rowLocked}
                            value={row.invoice_no}
                            onChange={(event) =>
                              updateRow(row.rowId, "invoice_no", event.target.value)
                            }
                            className={tableInputClass}
                            placeholder="INV-001"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            aria-label="Vehicle number"
                            disabled={rowLocked}
                            value={row.vehicle_no}
                            onChange={(event) =>
                              updateRow(row.rowId, "vehicle_no", event.target.value)
                            }
                            className={tableInputClass}
                            placeholder="ABC-123"
                          />
                        </td>
                        <td className="p-2">
                          <CreatableSelect
                            aria-label="Invoice party"
                            isClearable
                            isDisabled={loadingContext || rowLocked}
                            styles={customSelectStyles}
                            options={invoiceParties}
                            value={row.invoice_party}
                            onChange={(value) =>
                              updateRow(row.rowId, "invoice_party", value as SingleValue<Option>)
                            }
                            placeholder="Select..."
                          />
                        </td>
                        <td className="p-2 text-center flex gap-1 justify-end">
                          {!rowLocked ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDispatch(row)}
                                disabled={!canDispatch || row.isDispatching}
                                aria-label={canDispatch ? "Quick dispatch this row" : "Fill required fields to dispatch"}
                                title={canDispatch ? "Quick Dispatch" : "Complete invoice no, vehicle no, and quantity"}
                                className="text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors p-2 rounded disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-xs font-medium bg-indigo-50"
                              >
                                {row.isDispatching ? (
                                  <div className="h-4 w-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <>
                                    <Send className="h-4 w-4" />
                                    <span>Dispatch</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRecordPayment(row)}
                                disabled={!row.receiver}
                                aria-label="Record payment for this row"
                                title="Record payment for this shipment"
                                className="text-green-600 hover:text-green-800 hover:bg-green-50 transition-colors p-2 rounded disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-xs font-medium bg-green-50"
                              >
                                <CreditCard className="h-4 w-4" />
                                <span>Payment</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeRow(row)}
                                aria-label="Remove receiver row"
                                className="text-gray-400 hover:text-red-500 transition-colors p-1 rounded"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-green-600 font-medium px-2 py-1 bg-green-50 rounded">
                              ✓ Dispatched
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="relative z-10 bg-indigo-50 p-4 rounded-lg border border-indigo-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-indigo-600" />
                <label className="text-sm font-semibold text-indigo-900">Cumulative Principal Amount</label>
              </div>
              <div className="text-lg font-bold text-indigo-700">
                {calculateCumulativePrincipalAmount().toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
            </div>
            <p className="text-xs text-indigo-600 mt-2">
              Calculated as: Sum of (Receiver Quantity × Seller Rate) across all rows
            </p>
          </section>

          <section className="relative z-10">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-700 mb-4 border-b pb-2">
              Commission Config
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <label htmlFor="deal-commission-payer" className="block text-sm font-medium text-black mb-1">
                  Commission Payer
                </label>
                <select
                  id="deal-commission-payer"
                  aria-label="Commission payer"
                  value={formValues.commission_payer}
                  onChange={(event) => updateFormValue("commission_payer", event.target.value)}
                  className={inputBaseClass}
                >
                  <option value="BOTH">Both</option>
                  <option value="SELLER">Seller Only</option>
                  <option value="BUYER">Buyer Only</option>
                </select>
              </div>
              <div>
                <label htmlFor="deal-commission-basis" className="block text-sm font-medium text-black mb-1">
                  Commission Basis
                </label>
                <select
                  id="deal-commission-basis"
                  aria-label="Commission basis"
                  value={formValues.commission_basis}
                  onChange={(event) => updateFormValue("commission_basis", event.target.value)}
                  className={inputBaseClass}
                >
                  <option value="PER_MT">Per MT</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount</option>
                </select>
              </div>
              <div>
                <label htmlFor="deal-seller-side-rate" className="block text-sm font-medium text-black mb-1">
                  Seller Rate / Amt
                </label>
                <input
                  id="deal-seller-side-rate"
                  type="number"
                  step="0.01"
                  value={formValues.seller_side_rate}
                  onChange={(event) => updateFormValue("seller_side_rate", event.target.value)}
                  placeholder="0.00"
                  className={inputBaseClass}
                />
              </div>
              <div>
                <label htmlFor="deal-buyer-side-rate" className="block text-sm font-medium text-black mb-1">
                  Buyer Rate / Amt
                </label>
                <input
                  id="deal-buyer-side-rate"
                  type="number"
                  step="0.01"
                  value={formValues.buyer_side_rate}
                  onChange={(event) => updateFormValue("buyer_side_rate", event.target.value)}
                  placeholder="0.00"
                  className={inputBaseClass}
                />
              </div>
            </div>
            <div className="mt-4">
              <label htmlFor="deal-commission-remarks" className="block text-sm font-medium text-black mb-1">
                Remarks
              </label>
              <textarea
                id="deal-commission-remarks"
                rows={2}
                value={formValues.commission_remarks}
                onChange={(event) => updateFormValue("commission_remarks", event.target.value)}
                className={inputBaseClass}
                placeholder="Optional notes..."
              ></textarea>
            </div>
          </section>
        </form>

        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3 z-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-black hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="deal-form"
            disabled={submitting || loadingContext}
            className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            {submitting
              ? isEditMode
                ? "Saving Changes..."
                : "Saving Deal..."
              : isEditMode
                ? "Save Changes"
                : "Save Deal Workflow"}
          </button>
        </div>
      </div>

      {/* Dispatch Modal - opened when user clicks Dispatch button */}
      {showDispatchModal && selectedRowForDispatch && initialDeal && (
        <RecordLiftingModal
          prefillData={{
            dealId: initialDeal.id,
            receiverScheduleId: selectedRowForDispatch.scheduleId,
            invoiceNo: selectedRowForDispatch.invoice_no,
            vehicleNo: selectedRowForDispatch.vehicle_no,
            quantity: selectedRowForDispatch.expected_qty,
            receiverPartyId: selectedRowForDispatch.receiver?.value ? parseInt(selectedRowForDispatch.receiver.value) : undefined,
          }}
          onClose={() => {
            setShowDispatchModal(false);
            setSelectedRowForDispatch(null);
          }}
          onSuccess={async () => {
            setShowDispatchModal(false);
            setSelectedRowForDispatch(null);
            
            // Lock the dispatched row locally
            if (selectedRowForDispatch) {
              setRows((current) =>
                current.map((r) =>
                  r.rowId === selectedRowForDispatch.rowId
                    ? {
                        ...r,
                        isDispatchComplete: true,
                        lifted_quantity: selectedRowForDispatch.expected_qty,
                        execution_status: "DONE",
                      }
                    : r,
                ),
              );
            }

            // Refresh deal data from backend
            await onSuccess?.();
          }}
        />
      )}
    </div>
  );
}

