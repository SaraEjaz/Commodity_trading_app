"use client";

import { useEffect, useState } from "react";
import Select from "react-select";
import { X } from "lucide-react";
import toast from "react-hot-toast";

interface ReceiverScheduleOption {
  id: number;
  receiver_name: string;
  expected_qty: string;
  lifted_quantity: string;
  remaining_qty: string;
  execution_status: "PENDING" | "PARTIAL" | "DONE";
  invoice_party_id: number | null;
  invoice_party_name: string | null;
}

interface DealOption {
  id: number;
  contract_id: string;
  total_qty: string;
  lifted_quantity: string;
  remaining_qty: string;
  execution_status: "PENDING" | "PARTIAL" | "DONE";
  principal_buyer_id: number;
  buyer_name: string;
  receiver_schedules: ReceiverScheduleOption[];
}

interface MasterParty {
  value: string;
  label: string;
}

type DealSelectOption = DealOption & {
  value: number;
  label: string;
};

type ReceiverSelectValue = ReceiverScheduleOption & {
  value: number;
  label: string;
};

const customSelectStyles = {
  control: (base: object, state: { isFocused: boolean }) => ({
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
  singleValue: (base: object) => ({
    ...base,
    color: "#111827",
  }),
  option: (base: object, state: { isFocused: boolean; isSelected: boolean }) => ({
    ...base,
    color: "#111827",
    backgroundColor: state.isFocused ? "#f3f4f6" : state.isSelected ? "#e5e7eb" : "#ffffff",
  }),
  input: (base: object) => ({
    ...base,
    color: "#111827",
  }),
  menuList: (base: object) => ({ ...base, fontSize: "0.875rem" }),
};

const toNumber = (value: string | number | null | undefined) =>
  Number.parseFloat(String(value ?? 0)) || 0;

const formatMetric = (value: string | number) => toNumber(value).toFixed(2);

const getScheduleRemaining = (schedule: ReceiverScheduleOption) =>
  Math.max(toNumber(schedule.expected_qty) - toNumber(schedule.lifted_quantity), 0);

const getDealRemaining = (deal: DealOption) =>
  Math.max(toNumber(deal.total_qty) - toNumber(deal.lifted_quantity), 0);

const getActionableSchedules = (deal: DealOption) =>
  deal.receiver_schedules.filter((schedule) => getScheduleRemaining(schedule) > 0);

const isActionableDeal = (deal: DealOption) =>
  deal.receiver_schedules.length > 0
    ? getActionableSchedules(deal).length > 0
    : getDealRemaining(deal) > 0;

const formatApiError = (errorData: unknown): string => {
  if (typeof errorData === "string") {
    return errorData;
  }

  if (Array.isArray(errorData)) {
    return errorData.join(", ");
  }

  if (errorData && typeof errorData === "object") {
    return Object.entries(errorData as Record<string, unknown>)
      .map(([field, value]) => `${field}: ${formatApiError(value)}`)
      .join(" | ");
  }

  return "Unable to save lifting.";
};

interface LiftingSuccessPayload {
  id: number;
  receiver_schedule: number | null;
  invoice_no: string;
  vehicle_no: string;
  quantity_mt: string;
}

interface RecordLiftingModalProps {
  onClose: () => void;
  onSuccess: (result?: LiftingSuccessPayload) => Promise<void> | void;
  isInlineDispatch?: boolean;
  prefillData?: {
    dealId: number;
    receiverScheduleId: number | null;
    invoiceNo: string;
    vehicleNo: string;
    quantity: string;
    receiverPartyId?: number;
    invoicePartyId?: number;
  };
}

export default function RecordLiftingModal({
  onClose,
  onSuccess,
  isInlineDispatch = false,
  prefillData,
}: RecordLiftingModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [loadingContext, setLoadingContext] = useState(true);
  const [deals, setDeals] = useState<DealOption[]>([]);
  const [parties, setParties] = useState<MasterParty[]>([]);
  const [selectedDeal, setSelectedDeal] = useState<DealSelectOption | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<ReceiverSelectValue | null>(null);
  const [selectedInvoiceParty, setSelectedInvoiceParty] = useState<MasterParty | null>(null);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [quantity, setQuantity] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    const fetchContext = async () => {
      try {
        const [dealsResponse, partiesResponse] = await Promise.all([
          fetch("http://localhost:8000/api/meals/deals/", { cache: "no-store" }),
          fetch("http://localhost:8000/api/meals/master-data/parties/", {
            cache: "no-store",
          }),
        ]);

        if (!dealsResponse.ok || !partiesResponse.ok) {
          throw new Error("Failed to load lifting context.");
        }

        const dealData = (await dealsResponse.json()) as DealOption[];
        const partyData = (await partiesResponse.json()) as Array<{ id: number; name: string }>;

        const actionableDeals = dealData
          .map((deal) => ({
            ...deal,
            receiver_schedules: getActionableSchedules(deal),
          }))
          .filter(isActionableDeal);

        setDeals(actionableDeals);
        setParties(
          partyData.map((party) => ({
            value: String(party.id),
            label: party.name,
          })),
        );

        // If prefilled data is provided, auto-select the deal
        if (prefillData) {
          const targetDeal = actionableDeals.find((d) => d.id === prefillData.dealId);
          if (targetDeal) {
            const dealWithData = {
              ...targetDeal,
              value: targetDeal.id,
              label: `${targetDeal.contract_id} (${targetDeal.buyer_name})`,
            } as DealSelectOption;
            setSelectedDeal(dealWithData);
            setVehicleNo(prefillData.vehicleNo);
            setInvoiceNo(prefillData.invoiceNo);
            setQuantity(prefillData?.quantity?.toString() || "");

            if (prefillData.invoicePartyId) {
              const prefilledInvoiceParty =
                partyData.find((party) => party.id === prefillData.invoicePartyId) ?? null;
              if (prefilledInvoiceParty) {
                setSelectedInvoiceParty({
                  value: String(prefilledInvoiceParty.id),
                  label: prefilledInvoiceParty.name,
                });
              }
            }

            // If receiver schedule is provided, auto-select it
            if (prefillData.receiverScheduleId) {
              const schedule = targetDeal.receiver_schedules.find(
                (s) => s.id === prefillData.receiverScheduleId,
              );
              if (schedule) {
                setSelectedSchedule({
                  ...schedule,
                  value: schedule.id,
                  label: `${schedule.receiver_name} (${formatMetric(schedule.remaining_qty)} MT remaining)`,
                } as ReceiverSelectValue);
              }
            }
          }
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to load lifting form context.");
      } finally {
        setLoadingContext(false);
      }
    };

    void fetchContext();
  }, [prefillData]);

  useEffect(() => {
    if (!isInlineDispatch) {
      setSelectedSchedule(null);
      if (!prefillData) {
        setQuantity("");
      }
    }

    if (!selectedDeal) {
      setSelectedInvoiceParty(null);
      return;
    }

    if (selectedDeal.receiver_schedules.length === 0) {
      const mainBuyerValue = String(selectedDeal.principal_buyer_id);
      const mainBuyer =
        parties.find((party) => party.value === mainBuyerValue) ?? {
          value: mainBuyerValue,
          label: selectedDeal.buyer_name,
        };
      setSelectedInvoiceParty(mainBuyer);
      return;
    }

    if (!isInlineDispatch || !prefillData?.invoicePartyId) {
      setSelectedInvoiceParty(null);
    }
  }, [selectedDeal, parties, prefillData, isInlineDispatch]);

  useEffect(() => {
    if (prefillData?.invoicePartyId) {
      const prefilledInvoiceValue = String(prefillData.invoicePartyId);
      const prefilledParty =
        parties.find((option) => option.value === prefilledInvoiceValue) ?? {
          value: prefilledInvoiceValue,
          label: "Invoice Party",
        };
      setSelectedInvoiceParty(prefilledParty);
      return;
    }

    if (!selectedSchedule) {
      if (selectedDeal?.receiver_schedules.length) {
        setSelectedInvoiceParty(null);
      }
      return;
    }

    if (selectedSchedule.invoice_party_id) {
      const scheduleInvoiceValue = String(selectedSchedule.invoice_party_id);
      const party =
        parties.find((option) => option.value === scheduleInvoiceValue) ?? {
          value: scheduleInvoiceValue,
          label: selectedSchedule.invoice_party_name ?? "Schedule Invoice Party",
        };
      setSelectedInvoiceParty(party);
      return;
    }

    setSelectedInvoiceParty(null);
  }, [selectedSchedule, parties, prefillData?.invoicePartyId, selectedDeal?.receiver_schedules.length]);

  const dealOptions: DealSelectOption[] = deals.map((deal) => ({
    ...deal,
    value: deal.id,
    label: `${deal.contract_id} (${deal.buyer_name})`,
  }));

  const scheduleOptions: ReceiverSelectValue[] = selectedDeal
    ? selectedDeal.receiver_schedules.map((schedule) => ({
        ...schedule,
        value: schedule.id,
        label: `${schedule.receiver_name} (${formatMetric(schedule.remaining_qty)} MT remaining)`,
      }))
    : [];

  const requiresReceiverSelection = Boolean(
    selectedDeal && selectedDeal.receiver_schedules.length > 0,
  );
  const showCapacityCard = Boolean(
    selectedDeal && (!requiresReceiverSelection || selectedSchedule),
  );

  const allocated = selectedSchedule
    ? toNumber(selectedSchedule.expected_qty)
    : selectedDeal
      ? toNumber(selectedDeal.total_qty)
      : 0;
  const lifted = selectedSchedule
    ? toNumber(selectedSchedule.lifted_quantity)
    : selectedDeal
      ? toNumber(selectedDeal.lifted_quantity)
      : 0;
  const remaining = Math.max(allocated - lifted, 0);
  const quantityLocked = !selectedDeal || (requiresReceiverSelection && !selectedSchedule) || remaining <= 0;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedDeal) {
      toast.error("Please select an active deal.");
      return;
    }

    if (requiresReceiverSelection && !selectedSchedule) {
      toast.error("Please select the receiver being lifted.");
      return;
    }

    if (!selectedInvoiceParty) {
      toast.error("Please select a paying party.");
      return;
    }

    const quantityValue = Number.parseFloat(quantity);
    if (Number.isNaN(quantityValue) || quantityValue <= 0) {
      toast.error("Enter a lifting quantity greater than zero.");
      return;
    }

    if (quantityValue > remaining) {
      toast.error(`Cannot lift more than the remaining ${remaining.toFixed(2)} MT.`);
      return;
    }

    setSubmitting(true);

    const payload = {
      deal: selectedDeal.id,
      receiver_schedule: selectedSchedule ? selectedSchedule.id : null,
      invoice_no: invoiceNo,
      vehicle_no: vehicleNo,
      quantity_mt: quantityValue.toFixed(2),
      invoice_party: selectedInvoiceParty.value,
      remarks,
    };

    try {
      const response = await fetch("http://localhost:8000/api/meals/liftings/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const responseBody = await response.json().catch(() => null);

      if (!response.ok) {
        toast.error(formatApiError(responseBody));
        return;
      }

      toast.success("Lifting and invoice posted successfully.");
      await onSuccess((responseBody as LiftingSuccessPayload | null) ?? undefined);
    } catch (error) {
      console.error(error);
      toast.error("Network error while saving the lifting.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputBaseClass =
    "w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 transition-opacity">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
          <h2 className="text-xl font-semibold text-gray-900">Record Lifting (Dispatch)</h2>
          <button
            onClick={onClose}
            aria-label="Close modal"
            title="Close modal"
            className="text-gray-400 hover:text-gray-600 rounded-lg p-1 hover:bg-gray-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="space-y-4">
            {isInlineDispatch ? (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-900 font-medium">
                  Deal ID: {selectedDeal?.contract_id ?? prefillData?.dealId} | Receiver:{" "}
                  {selectedSchedule?.receiver_name ?? "General Lifting"}
                </p>
              </div>
            ) : null}

            <div className="relative z-50">
              <label htmlFor="record-lifting-deal" className="block text-sm font-medium text-black mb-1">
                Select Active Deal
              </label>
              <Select
                inputId="record-lifting-deal"
                aria-label="Select active deal"
                isLoading={loadingContext}
                isDisabled={isInlineDispatch}
                options={dealOptions}
                styles={customSelectStyles}
                value={selectedDeal}
                onChange={(value) => setSelectedDeal(value as DealSelectOption | null)}
                placeholder="Search by contract ID or buyer..."
                noOptionsMessage={() => "No active deals with remaining quantity."}
              />
            </div>

            {requiresReceiverSelection || (isInlineDispatch && selectedSchedule) ? (
              <div className="relative z-40">
                <label htmlFor="record-lifting-receiver" className="block text-sm font-medium text-black mb-1">
                  Select Specific Receiver
                </label>
                <Select
                  inputId="record-lifting-receiver"
                  aria-label="Select specific receiver"
                  isDisabled={!selectedDeal || isInlineDispatch}
                  options={scheduleOptions}
                  styles={customSelectStyles}
                  value={selectedSchedule}
                  onChange={(value) => setSelectedSchedule(value as ReceiverSelectValue | null)}
                  placeholder="Select receiver schedule..."
                  noOptionsMessage={() => "All receivers under this deal are already completed."}
                />
              </div>
            ) : null}


            {showCapacityCard && !isInlineDispatch ? (
              <div className="bg-indigo-50 border border-indigo-100 rounded-md p-4 flex flex-col gap-3 text-sm md:flex-row md:items-center md:justify-between">
                <div className="text-indigo-900">
                  <span className="font-semibold block text-indigo-700 uppercase tracking-wider text-xs mb-1">
                    Execution Status
                  </span>
                  Allocated: <span className="font-medium">{allocated.toFixed(2)} MT</span>
                </div>
                <div className="text-indigo-900">
                  Lifted: <span className="font-medium">{lifted.toFixed(2)} MT</span>
                </div>
                <div className="text-indigo-900 md:text-right">
                  Remaining:{" "}
                  <span
                    className={`font-bold ${remaining === 0 ? "text-green-600" : "text-amber-600"}`}
                  >
                    {remaining.toFixed(2)} MT
                  </span>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 relative z-30">
              <div>
                <label htmlFor="record-lifting-invoice-no" className="block text-sm font-medium text-black mb-1">
                  Invoice Number
                </label>
                <input
                  id="record-lifting-invoice-no"
                  required
                  type="text"
                  value={invoiceNo}
                  onChange={(event) => setInvoiceNo(event.target.value)}
                  readOnly={isInlineDispatch}
                  placeholder="e.g. INV-2024-001"
                  className={inputBaseClass + (isInlineDispatch ? " bg-gray-100 cursor-not-allowed" : "")}
                />
              </div>
              <div>
                <label htmlFor="record-lifting-vehicle" className="block text-sm font-medium text-black mb-1">
                  Vehicle Registration No.
                </label>
                <input
                  id="record-lifting-vehicle"
                  required
                  type="text"
                  value={vehicleNo}
                  onChange={(event) => setVehicleNo(event.target.value)}
                  readOnly={isInlineDispatch}
                  placeholder="e.g. KHI-9021"
                  className={inputBaseClass + (isInlineDispatch ? " bg-gray-100 cursor-not-allowed" : "")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 relative z-30">
              <div>
                <label htmlFor="record-lifting-quantity" className="block text-sm font-medium text-black mb-1">
                  Lifting Quantity (MT)
                </label>
                <input
                  id="record-lifting-quantity"
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={remaining > 0 ? remaining : undefined}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  readOnly={isInlineDispatch}
                  placeholder="0.00"
                  disabled={quantityLocked || isInlineDispatch}
                  className={`${inputBaseClass} disabled:bg-gray-100 disabled:cursor-not-allowed`}
                />
                {showCapacityCard ? (
                  <p className="mt-2 text-xs text-gray-500">
                    Max allowed for this lifting: {remaining.toFixed(2)} MT.
                  </p>
                ) : requiresReceiverSelection ? (
                  <p className="mt-2 text-xs text-gray-500">
                    Pick a receiver first so the exact remaining quantity can be enforced.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="relative z-20">
              <label htmlFor="record-lifting-invoice-party" className="block text-sm font-medium text-black mb-1">
                Invoice / Paying Party
              </label>
              {!isInlineDispatch && (
                <p className="text-xs text-gray-500 mb-2">
                  Defaults from the selected buyer or receiver schedule, but remains editable.
                </p>
              )}
              <Select
                inputId="record-lifting-invoice-party"
                aria-label="Invoice paying party"
                options={parties}
                styles={customSelectStyles}
                value={selectedInvoiceParty}
                isDisabled={isInlineDispatch}
                onChange={(value) => setSelectedInvoiceParty(value as MasterParty | null)}
                placeholder="Select paying party..."
              />
            </div>

            {!isInlineDispatch ? (
              <div>
                <label htmlFor="record-lifting-remarks" className="block text-sm font-medium text-black mb-1">
                  Logistics Remarks
                </label>
                <input
                  id="record-lifting-remarks"
                  type="text"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  placeholder="Optional notes"
                  className={inputBaseClass}
                />
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-black hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || quantityLocked}
              className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
            >
              {submitting ? "Executing..." : "Post Dispatch & Invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}








