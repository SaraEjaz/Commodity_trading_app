"use client";

import { useCallback, useEffect, useState } from "react";
import { Edit3, Plus, Trash2, X, Send, CreditCard } from "lucide-react";
import CreatableSelect from "react-select/creatable";
import type { SingleValue, StylesConfig } from "react-select";
import toast from "react-hot-toast";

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
  status: string;
  invoice_no: string;
  vehicle_no: string;
  invoice_party: Option | null;
  payment_responsibility: string;
  remarks: string;
  isDispatching: boolean;
  isDispatchComplete: boolean;
  isPaid: boolean;
  liftingId: number | null;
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
  status: "PENDING",
  invoice_no: "",
  vehicle_no: "",
  invoice_party: null,
  payment_responsibility: "BUYER_PAYS",
  remarks: "",
  isDispatching: false,
  isDispatchComplete: false,
  isPaid: false,
  liftingId: null,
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
type ReceiverScheduleRecord = DealRecord["receiver_schedules"][number] & {
  invoice_no?: string | null;
  vehicle_no?: string | null;
  payment_status?: string | null;
  status?: string | null;
  lifting_id?: number | null;
};

type DealLiftingRecord = {
  id?: number;
  receiver_schedule?:
    | number
    | {
        id?: number;
        receiver_id?: number | null;
        receiver_name?: string | null;
        invoice_party_id?: number | null;
        invoice_party_name?: string | null;
      }
    | null;
  receiver_schedule_id?: number | null;
  receiver_id?: number | null;
  receiver_name?: string | null;
  quantity_mt?: string | number | null;
  invoice_no?: string | null;
  vehicle_no?: string | null;
  invoice_party_id?: number | null;
  invoice_party_name?: string | null;
  status?: string | null;
  execution_status?: string | null;
};

type DealDetailsResponse = DealRecord & {
  receiver_schedules?: ReceiverScheduleRecord[];
  liftings?: DealLiftingRecord[];
};

interface MasterDataContext {
  commodities: Option[];
  sellers: Option[];
  buyers: Option[];
  receivers: Option[];
  invoiceParties: Option[];
}

interface DispatchSuccessPayload {
  id: number;
  receiver_schedule: number | null;
  invoice_no: string;
  vehicle_no: string;
  quantity_mt: string;
}

const toOption = (item: MasterDataItem): Option => ({
  value: String(item.id),
  label: item.name,
});

const fetchMasterDataContext = async (): Promise<MasterDataContext> => {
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

  return {
    commodities: commodityData.map(toOption),
    sellers: sellerData.map(toOption),
    buyers: buyerData.map(toOption),
    receivers: receiverData.map(toOption),
    invoiceParties: invoicePartyData.map(toOption),
  };
};

const getLiftingScheduleContext = (lifting: DealLiftingRecord) =>
  lifting.receiver_schedule && typeof lifting.receiver_schedule === "object"
    ? lifting.receiver_schedule
    : null;

const getLiftingScheduleId = (lifting: DealLiftingRecord) => {
  if (typeof lifting.receiver_schedule === "number") {
    return lifting.receiver_schedule;
  }

  const scheduleContext = getLiftingScheduleContext(lifting);
  if (typeof scheduleContext?.id === "number") {
    return scheduleContext.id;
  }

  return lifting.receiver_schedule_id ?? null;
};

const getLiftingReceiverId = (lifting: DealLiftingRecord) => {
  const scheduleContext = getLiftingScheduleContext(lifting);
  if (typeof scheduleContext?.receiver_id === "number") {
    return scheduleContext.receiver_id;
  }

  return lifting.receiver_id ?? null;
};

const getLiftingReceiverName = (lifting: DealLiftingRecord) => {
  const scheduleContext = getLiftingScheduleContext(lifting);
  return scheduleContext?.receiver_name ?? lifting.receiver_name ?? "Receiver";
};

const getLiftingInvoicePartyId = (lifting: DealLiftingRecord) => {
  const scheduleContext = getLiftingScheduleContext(lifting);
  if (typeof scheduleContext?.invoice_party_id === "number") {
    return scheduleContext.invoice_party_id;
  }

  return lifting.invoice_party_id ?? null;
};

const getLiftingInvoicePartyName = (lifting: DealLiftingRecord) => {
  const scheduleContext = getLiftingScheduleContext(lifting);
  return scheduleContext?.invoice_party_name ?? lifting.invoice_party_name ?? "Invoice Party";
};

const buildReceiverRows = (
  dealData: DealDetailsResponse,
  receiverOptions: Option[],
  invoiceOptions: Option[],
  existingRows: ReceiverRow[] = [],
): ReceiverRow[] => {
  const schedules = (Array.isArray(dealData.receiver_schedules) ? dealData.receiver_schedules : []) as ReceiverScheduleRecord[];
  const liftings = Array.isArray(dealData.liftings) ? dealData.liftings : [];
  const latestLiftingByScheduleId = new Map<number, DealLiftingRecord>();

  liftings.forEach((lifting) => {
    const scheduleId = getLiftingScheduleId(lifting);
    if (scheduleId !== null) {
      latestLiftingByScheduleId.set(scheduleId, lifting);
    }
  });

  if (schedules.length > 0) {
    return schedules.map((schedule) => {
      const existing = existingRows.find((row) => row.scheduleId === schedule.id);
      const latestLifting = latestLiftingByScheduleId.get(schedule.id);
      const liftingId = latestLifting?.id ?? schedule.lifting_id ?? existing?.liftingId ?? null;
      const status =
        latestLifting?.execution_status ??
        latestLifting?.status ??
        schedule.status ??
        schedule.execution_status ??
        "PENDING";
      const invoicePartyId = latestLifting ? getLiftingInvoicePartyId(latestLifting) : schedule.invoice_party_id;
      const invoicePartyName = latestLifting
        ? getLiftingInvoicePartyName(latestLifting)
        : schedule.invoice_party_name ?? "Invoice Party";

      return {
        rowId: existing?.rowId ?? createRowId(),
        scheduleId: schedule.id,
        receiver: findOrCreateOption(
          receiverOptions,
          latestLifting ? getLiftingReceiverId(latestLifting) : schedule.receiver_id,
          latestLifting ? getLiftingReceiverName(latestLifting) : schedule.receiver_name,
        ),
        expected_qty: toInputValue(schedule.expected_qty),
        lifted_quantity: toInputValue(latestLifting?.quantity_mt ?? schedule.lifted_quantity),
        execution_status: schedule.execution_status,
        status,
        invoice_no: latestLifting?.invoice_no ?? existing?.invoice_no ?? "",
        vehicle_no: latestLifting?.vehicle_no ?? existing?.vehicle_no ?? "",
        invoice_party: invoicePartyId
          ? findOrCreateOption(invoiceOptions, invoicePartyId, invoicePartyName)
          : existing?.invoice_party ?? null,
        payment_responsibility: schedule.payment_responsibility,
        remarks: schedule.remarks ?? existing?.remarks ?? "",
        isDispatching: false,
        isDispatchComplete:
          Boolean(liftingId) || status === "DONE" || toNumber(latestLifting?.quantity_mt ?? schedule.lifted_quantity) > 0,
        isPaid: schedule.payment_status === "PAID" || existing?.isPaid || false,
        liftingId,
      };
    });
  }

  if (liftings.length > 0) {
    return liftings.map((lifting) => {
      const scheduleId = getLiftingScheduleId(lifting);
      const existing = existingRows.find(
        (row) => row.scheduleId === scheduleId || row.liftingId === (lifting.id ?? null),
      );
      const invoicePartyId = getLiftingInvoicePartyId(lifting);

      return {
        rowId: existing?.rowId ?? createRowId(),
        scheduleId,
        receiver: findOrCreateOption(
          receiverOptions,
          getLiftingReceiverId(lifting),
          getLiftingReceiverName(lifting),
        ),
        expected_qty: toInputValue(existing?.expected_qty ?? lifting.quantity_mt),
        lifted_quantity: toInputValue(lifting.quantity_mt),
        execution_status: lifting.execution_status ?? lifting.status ?? "DONE",
        status: lifting.execution_status ?? lifting.status ?? "DONE",
        invoice_no: lifting.invoice_no ?? existing?.invoice_no ?? "",
        vehicle_no: lifting.vehicle_no ?? existing?.vehicle_no ?? "",
        invoice_party: invoicePartyId
          ? findOrCreateOption(invoiceOptions, invoicePartyId, getLiftingInvoicePartyName(lifting))
          : existing?.invoice_party ?? null,
        payment_responsibility: existing?.payment_responsibility ?? "BUYER_PAYS",
        remarks: existing?.remarks ?? "",
        isDispatching: false,
        isDispatchComplete: true,
        isPaid: existing?.isPaid ?? false,
        liftingId: lifting.id ?? null,
      };
    });
  }

  return [createEmptyReceiverRow()];
};

const buildCreatableOption = (inputValue: string, currentOptions: Option[]) => {
  const trimmedValue = inputValue.trim();
  if (!trimmedValue) {
    return null;
  }

  return (
    currentOptions.find(
      (option) =>
        option.value === trimmedValue || option.label.toLowerCase() === trimmedValue.toLowerCase(),
    ) ?? {
      value: trimmedValue,
      label: trimmedValue,
    }
  );
};
export default function CreateDealModal({
  onClose,
  onSuccess: _onSuccess,
  mode = "create",
  initialDeal = null,
}: CreateDealModalProps) {
  const isEditMode = mode === "edit" && initialDeal !== null;
  void _onSuccess;

  // ==================== PROGRESSIVE SAVE STATE ====================
  const [savingStage, setSavingStage] = useState<"details" | "commission" | "receivers">(
    isEditMode ? "receivers" : "details",
  );
  const [savedDealId, setSavedDealId] = useState<number | null>(isEditMode ? initialDeal?.id ?? null : null);

  // ==================== FORM STATE ====================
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

  // ==================== DISPATCH MODAL STATE ====================
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [selectedRowForDispatch, setSelectedRowForDispatch] = useState<ReceiverRow | null>(null);

    const applyMasterDataContext = useCallback((context: MasterDataContext) => {
    setCommodities(context.commodities);
    setSellers(context.sellers);
    setBuyers(context.buyers);
    setReceivers(context.receivers);
    setInvoiceParties(context.invoiceParties);
  }, []);

  const syncPrimarySelections = useCallback((dealData: DealDetailsResponse, context: MasterDataContext) => {
    setSelectedCommodity(
      findOrCreateOption(
        context.commodities,
        dealData.commodity_id,
        dealData.commodity_name,
      ),
    );
    setSelectedSeller(
      findOrCreateOption(context.sellers, dealData.seller_id, dealData.seller_name),
    );
    setSelectedBuyer(
      findOrCreateOption(
        context.buyers,
        dealData.principal_buyer_id,
        dealData.buyer_name,
      ),
    );
    setFormValues({
      deal_date: dealData.deal_date ?? new Date().toISOString().split("T")[0],
      total_qty: toInputValue(dealData.total_qty),
      seller_rate: toInputValue(dealData.seller_rate),
      unit: dealData.unit ?? "MT",
      commission_payer: dealData.commission_payer,
      commission_basis: dealData.commission_basis,
      seller_side_rate: toInputValue(dealData.seller_side_rate),
      buyer_side_rate: toInputValue(dealData.buyer_side_rate),
      commission_remarks: dealData.commission_remarks ?? "",
    });
  }, []);

  const hydrateDealState = useCallback((
    dealData: DealDetailsResponse,
    context: MasterDataContext,
    existingRows: ReceiverRow[] = [],
  ) => {
    setSavedDealId(dealData.id);
    syncPrimarySelections(dealData, context);
    setRows(buildReceiverRows(dealData, context.receivers, context.invoiceParties, existingRows));
  }, [syncPrimarySelections]);

  const fetchDealById = useCallback(async (dealId: number) => {
    const response = await fetch(`http://localhost:8000/api/meals/deals/${dealId}/`, {
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await readErrorPayload(response);
      throw new Error(errorBody);
    }

    return (await response.json()) as DealDetailsResponse;
  }, []);

  const refreshDealState = useCallback(async (dealId: number, existingRows: ReceiverRow[] = []) => {
    const [context, dealData] = await Promise.all([
      fetchMasterDataContext(),
      fetchDealById(dealId),
    ]);

    applyMasterDataContext(context);
    hydrateDealState(dealData, context, existingRows);
    return dealData;
  }, [applyMasterDataContext, fetchDealById, hydrateDealState]);
  const handleLocalOptionCreate = (
    inputValue: string,
    currentOptions: Option[],
    setOptions: (value: Option[] | ((current: Option[]) => Option[])) => void,
    onSelect: (option: Option) => void,
  ) => {
    const option = buildCreatableOption(inputValue, currentOptions);
    if (!option) {
      return;
    }

    setOptions((current) =>
      current.some(
        (item) =>
          item.value === option.value || item.label.toLowerCase() === option.label.toLowerCase(),
      )
        ? current
        : [...current, option],
    );
    onSelect(option);
  };

  useEffect(() => {
    let isMounted = true;

    const loadContext = async () => {
      setLoadingContext(true);

      try {
        const context = await fetchMasterDataContext();
        if (!isMounted) {
          return;
        }

        applyMasterDataContext(context);

        let dealToHydrate = initialDeal as DealDetailsResponse | null;
        if (isEditMode && initialDeal?.id) {
          try {
            dealToHydrate = await fetchDealById(initialDeal.id);
          } catch (error) {
            console.error("Failed to fetch latest deal details:", error);
          }
        }

        if (!isMounted) {
          return;
        }

        if (dealToHydrate) {
          hydrateDealState(dealToHydrate, context);
        }
      } catch (error) {
        console.error("Failed to fetch deal form context:", error);
        toast.error("Failed to load deal form context.");
      } finally {
        if (isMounted) {
          setLoadingContext(false);
        }
      }
    };

    void loadContext();

    return () => {
      isMounted = false;
    };
  }, [applyMasterDataContext, fetchDealById, hydrateDealState, initialDeal, isEditMode]);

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

  // ==================== PROGRESSIVE SAVE HANDLERS ====================

  const handleSaveDealDetails = async (event?: React.FormEvent<HTMLFormElement>) => {
    if (event) {
      event.preventDefault();
    }

    if (!selectedCommodity || !selectedSeller || !selectedBuyer) {
      toast.error("Please select commodity, seller, and principal buyer.");
      return;
    }

    const totalQtyValue = toNumber(formValues.total_qty);
    if (totalQtyValue <= 0) {
      toast.error("Total quantity must be greater than zero.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        deal_date: formValues.deal_date,
        unit: formValues.unit,
        commodity: selectedCommodity.value,
        total_qty: formValues.total_qty,
        seller_rate: formValues.seller_rate || "0.00",
        seller: selectedSeller.value,
        principal_buyer: selectedBuyer.value,
      };

      const endpoint = isEditMode
        ? `http://localhost:8000/api/meals/deals/${initialDeal!.id}/`
        : "http://localhost:8000/api/meals/deals/";

      const response = await fetch(endpoint, {
        method: isEditMode ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorBody = await readErrorPayload(response);
        toast.error(errorBody);
        return;
      }

      const savedDeal = (await response.json()) as DealDetailsResponse;
      setSavedDealId(savedDeal.id);

      try {
        const refreshedContext = await fetchMasterDataContext();
        applyMasterDataContext(refreshedContext);
        syncPrimarySelections(savedDeal, refreshedContext);
      } catch (error) {
        console.error("Failed to refresh master data after deal save:", error);
      }

      setSavingStage("commission");
      toast.success("Deal details saved. Now configure commission.");
    } catch (error) {
      console.error(error);
      toast.error("Network error saving deal details.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCommission = async () => {
    if (!savedDealId) {
      toast.error("Deal must be saved first.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        commission_payer: formValues.commission_payer,
        commission_basis: formValues.commission_basis,
        seller_side_rate: formValues.seller_side_rate || "0.00",
        buyer_side_rate: formValues.buyer_side_rate || "0.00",
        commission_remarks: formValues.commission_remarks,
      };

      const response = await fetch(
        `http://localhost:8000/api/meals/deals/${savedDealId}/`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        const errorBody = await readErrorPayload(response);
        toast.error(errorBody);
        return;
      }

      setSavingStage("receivers");
      toast.success("Commission config saved. Add receivers and dispatch.");
    } catch (error) {
      console.error(error);
      toast.error("Network error saving commission config.");
    } finally {
      setSubmitting(false);
    }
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

  const handleRecordPayment = (row: ReceiverRow) => {
    if (!row.receiver) {
      toast.error("Please select a receiver for this row.");
      return;
    }
    toast.loading("Payment recording flow coming soon. Feature under development.");
  };

  const handleCloseModal = () => {
    onClose();
  };

  const inputBaseClass =
    "w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500";
  const tableInputClass =
    "w-full rounded border-gray-300 border px-2 py-1.5 text-gray-900 bg-white placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500";

  // Calculate total allocated and remaining quantities
  const totalQtyValue = toNumber(formValues.total_qty);
  
  // For backend rows: use lifted_quantity (what was actually dispatched)
  // For new rows: use expected_qty (what will be allocated if user saves)
  const backendLiftedQty = rows
    .filter(row => row.scheduleId !== null)
    .reduce((sum, row) => sum + toNumber(row.lifted_quantity), 0);
  
  const newRowAllocatedQty = rows
    .filter(row => row.scheduleId === null)
    .reduce((sum, row) => sum + toNumber(row.expected_qty), 0);
  
  // Remaining = Total - (Already lifted from backend) - (Newly allocated from new rows)
  const remainingQty = Math.max(totalQtyValue - backendLiftedQty - newRowAllocatedQty, 0);
  const isFullyAllocated = remainingQty <= 0 && totalQtyValue > 0;

  const totalLifted = toNumber(initialDeal?.lifted_quantity);
  const dealDetailsSaved = savedDealId !== null;
  const commissionSaved = savingStage === "receivers" || isEditMode;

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
                  : "Progressive save: Details → Commission → Receivers"}
              </p>
            </div>
          </div>
          <button
            onClick={handleCloseModal}
            aria-label="Close modal"
            title="Close modal"
            className="text-gray-400 hover:text-gray-600 rounded-lg p-1 hover:bg-gray-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-8">
          {/* ==================== SECTION 1: DEAL DETAILS ==================== */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-700 border-b pb-2 flex-1">
                Step 1: Deal Details {dealDetailsSaved && <span className="ml-2 text-green-600">✓</span>}
              </h3>
            </div>

            <div className={`space-y-6 p-4 rounded-lg border ${dealDetailsSaved ? "border-gray-200 bg-gray-50/50" : "border-indigo-200 bg-indigo-50/30"}`}>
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
                    isDisabled={loadingContext || dealDetailsSaved}
                    options={commodities}
                    styles={customSelectStyles}
                    value={selectedCommodity}
                    onChange={(value) => setSelectedCommodity(value as SingleValue<Option>)}
                    onCreateOption={(inputValue) =>
                      handleLocalOptionCreate(inputValue, commodities, setCommodities, setSelectedCommodity)
                    }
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
                    disabled={dealDetailsSaved}
                    value={formValues.unit}
                    onChange={(event) => updateFormValue("unit", event.target.value)}
                    className={inputBaseClass + (dealDetailsSaved ? " bg-gray-100 cursor-not-allowed" : "")}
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
                    disabled={dealDetailsSaved}
                    min={isEditMode && totalLifted > 0 ? totalLifted : undefined}
                    step="0.01"
                    value={formValues.total_qty}
                    onChange={(event) => updateFormValue("total_qty", event.target.value)}
                    placeholder="0.00"
                    className={inputBaseClass + (dealDetailsSaved ? " bg-gray-100 cursor-not-allowed" : "")}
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
                    disabled={dealDetailsSaved}
                    step="0.01"
                    min="0"
                    value={formValues.seller_rate}
                    onChange={(event) => updateFormValue("seller_rate", event.target.value)}
                    placeholder="0.00"
                    className={inputBaseClass + (dealDetailsSaved ? " bg-gray-100 cursor-not-allowed" : "")}
                  />
                </div>

                {/* Row 3: Principal Amount, Seller, Principal Buyer */}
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
                  <p className="mt-2 text-xs text-gray-500">Total Qty × Seller Rate</p>
                </div>

                <div className="relative z-30">
                  <label htmlFor="deal-seller" className="block text-sm font-medium text-black mb-1">
                    Seller (Supplier)
                  </label>
                  <CreatableSelect
                    inputId="deal-seller"
                    aria-label="Seller"
                    isClearable
                    isDisabled={loadingContext || dealDetailsSaved}
                    options={sellers}
                    styles={customSelectStyles}
                    value={selectedSeller}
                    onChange={(value) => setSelectedSeller(value as SingleValue<Option>)}
                    onCreateOption={(inputValue) =>
                      handleLocalOptionCreate(inputValue, sellers, setSellers, setSelectedSeller)
                    }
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
                    isDisabled={loadingContext || dealDetailsSaved}
                    options={buyers}
                    styles={customSelectStyles}
                    value={selectedBuyer}
                    onChange={(value) => setSelectedBuyer(value as SingleValue<Option>)}
                    onCreateOption={(inputValue) =>
                      handleLocalOptionCreate(inputValue, buyers, setBuyers, setSelectedBuyer)
                    }
                    placeholder="Select or type..."
                  />
                </div>

                {/* Row 4: Deal Date */}
                <div className="relative z-10">
                  <label htmlFor="deal-date" className="block text-sm font-medium text-black mb-1">
                    Deal Date
                  </label>
                  <input
                    id="deal-date"
                    type="date"
                    required
                    disabled={dealDetailsSaved}
                    value={formValues.deal_date}
                    onChange={(event) => updateFormValue("deal_date", event.target.value)}
                    className={inputBaseClass + (dealDetailsSaved ? " bg-gray-100 cursor-not-allowed" : "")}
                  />
                </div>
              </div>

              {!dealDetailsSaved && (
                <div className="flex justify-end pt-4 border-t border-indigo-100">
                  <button
                    onClick={() => void handleSaveDealDetails()}
                    disabled={submitting || loadingContext}
                    className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                  >
                    {submitting ? "Saving..." : "Save Deal & Continue"}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* ==================== SECTION 2: COMMISSION CONFIG ==================== */}
          <section className={dealDetailsSaved ? "" : "opacity-50 pointer-events-none"}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-700 border-b pb-2 flex-1">
                Step 2: Commission Config {commissionSaved && <span className="ml-2 text-green-600">✓</span>}
              </h3>
            </div>

            <div className={`space-y-6 p-4 rounded-lg border ${commissionSaved ? "border-gray-200 bg-gray-50/50" : "border-indigo-200 bg-indigo-50/30"}`}>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div>
                  <label htmlFor="deal-commission-payer" className="block text-sm font-medium text-black mb-1">
                    Commission Payer
                  </label>
                  <select
                    id="deal-commission-payer"
                    aria-label="Commission payer"
                    disabled={!dealDetailsSaved || commissionSaved}
                    value={formValues.commission_payer}
                    onChange={(event) => updateFormValue("commission_payer", event.target.value)}
                    className={inputBaseClass + (commissionSaved ? " bg-gray-100 cursor-not-allowed" : "")}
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
                    disabled={!dealDetailsSaved || commissionSaved}
                    value={formValues.commission_basis}
                    onChange={(event) => updateFormValue("commission_basis", event.target.value)}
                    className={inputBaseClass + (commissionSaved ? " bg-gray-100 cursor-not-allowed" : "")}
                  >
                    <option value="PER_MT">Per {formValues.unit}</option>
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
                    disabled={!dealDetailsSaved || commissionSaved}
                    step="0.01"
                    value={formValues.seller_side_rate}
                    onChange={(event) => updateFormValue("seller_side_rate", event.target.value)}
                    placeholder="0.00"
                    className={inputBaseClass + (commissionSaved ? " bg-gray-100 cursor-not-allowed" : "")}
                  />
                </div>
                <div>
                  <label htmlFor="deal-buyer-side-rate" className="block text-sm font-medium text-black mb-1">
                    Buyer Rate / Amt
                  </label>
                  <input
                    id="deal-buyer-side-rate"
                    type="number"
                    disabled={!dealDetailsSaved || commissionSaved}
                    step="0.01"
                    value={formValues.buyer_side_rate}
                    onChange={(event) => updateFormValue("buyer_side_rate", event.target.value)}
                    placeholder="0.00"
                    className={inputBaseClass + (commissionSaved ? " bg-gray-100 cursor-not-allowed" : "")}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="deal-commission-remarks" className="block text-sm font-medium text-black mb-1">
                  Remarks
                </label>
                <textarea
                  id="deal-commission-remarks"
                  rows={2}
                  disabled={!dealDetailsSaved || commissionSaved}
                  value={formValues.commission_remarks}
                  onChange={(event) => updateFormValue("commission_remarks", event.target.value)}
                  className={inputBaseClass + (commissionSaved ? " bg-gray-100 cursor-not-allowed" : "")}
                  placeholder="Optional notes..."
                ></textarea>
              </div>

              {dealDetailsSaved && !commissionSaved && (
                <div className="flex justify-end pt-4 border-t border-indigo-100">
                  <button
                    onClick={handleSaveCommission}
                    disabled={submitting}
                    className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                  >
                    {submitting ? "Saving..." : "Save Commission & Continue"}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* ==================== SECTION 3: RECEIVERS/SHIPMENTS ==================== */}
          <section className={commissionSaved ? "relative z-20" : "opacity-50 pointer-events-none relative z-20"}>
            <div className="flex items-center justify-between mb-4 border-b pb-2">
              <div className="flex items-center gap-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-700">
                  Step 3: Receiver / Shipments (Quick Dispatch)
                </h3>
                {commissionSaved && (
                  <div className="flex items-center gap-2 px-3 py-1 bg-amber-50 border border-amber-200 rounded">
                    <span className="text-xs font-medium text-amber-700">Remaining:</span>
                    <span className="text-sm font-bold text-amber-900">{remainingQty.toFixed(2)} {formValues.unit}</span>
                  </div>
                )}
              </div>
              {commissionSaved && (
                <button
                  type="button"
                  onClick={addRow}
                  disabled={isFullyAllocated}
                  className={`flex items-center gap-1 text-xs font-medium ${isFullyAllocated ? "text-gray-400 cursor-not-allowed" : "text-indigo-600 hover:text-indigo-800"}`}
                  title={isFullyAllocated ? "All quantity has been allocated" : "Add a new receiver row"}
                >
                  <Plus className="h-4 w-4" /> Add Row
                </button>
              )}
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
                    const isDispatched =
                      Boolean(row.liftingId) || row.status === "DONE" || row.isDispatchComplete;
                    const rowLocked = liftedQty > 0 || isDispatched;
                    const canDispatch =
                      Boolean(row.receiver) &&
                      Boolean(row.invoice_no) &&
                      Boolean(row.vehicle_no) &&
                      toNumber(row.expected_qty) > 0 &&
                      !isDispatched &&
                      !row.isDispatching;

                    return (
                      <tr key={row.rowId} className={rowLocked ? "bg-gray-50" : ""}>
                        <td className="p-2">
                          <CreatableSelect
                            aria-label="Receiver party"
                            isClearable
                            isDisabled={loadingContext || rowLocked || !commissionSaved}
                            styles={customSelectStyles}
                            options={receivers}
                            value={row.receiver}
                            onChange={(value) =>
                              updateRow(row.rowId, "receiver", value as SingleValue<Option>)
                            }
                            onCreateOption={(inputValue) =>
                              handleLocalOptionCreate(inputValue, receivers, setReceivers, (option) =>
                                updateRow(row.rowId, "receiver", option),
                              )
                            }
                            placeholder="Select..."
                          />
                        </td>
                        <td className="p-2">
                          {(() => {
                            const inputQty = toNumber(row.expected_qty);
                            const isOver = inputQty > remainingQty + toNumber(row.expected_qty);
                            return (
                              <>
                                <input
                                  required
                                  type="number"
                                  aria-label="Receiver quantity"
                                  min={rowLocked ? liftedQty : undefined}
                                  disabled={rowLocked || !commissionSaved}
                                  step="0.01"
                                  value={row.expected_qty}
                                  onChange={(event) => {
                                    const newQty = toNumber(event.target.value);
                                    const totalRemaining = remainingQty + toNumber(row.expected_qty);
                                    if (newQty > totalRemaining) {
                                      toast.error(`Quantity cannot exceed remaining ${totalRemaining.toFixed(2)} ${formValues.unit}.`);
                                      return;
                                    }
                                    updateRow(row.rowId, "expected_qty", event.target.value);
                                  }}
                                  className={tableInputClass + (isOver ? " border-red-500 border-2 bg-red-50" : "")}
                                  placeholder="0.00"
                                />
                                {rowLocked ? (
                                  <p className="mt-1 text-[11px] text-gray-500">
                                    Dispatched {liftedQty.toFixed(2)} {formValues.unit}
                                  </p>
                                ) : null}
                              </>
                            );
                          })()}
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            aria-label="Invoice number"
                            disabled={rowLocked || !commissionSaved}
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
                            disabled={rowLocked || !commissionSaved}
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
                            isDisabled={loadingContext || rowLocked || !commissionSaved}
                            styles={customSelectStyles}
                            options={invoiceParties}
                            value={row.invoice_party}
                            onChange={(value) =>
                              updateRow(row.rowId, "invoice_party", value as SingleValue<Option>)
                            }
                            onCreateOption={(inputValue) =>
                              handleLocalOptionCreate(
                                inputValue,
                                invoiceParties,
                                setInvoiceParties,
                                (option) => updateRow(row.rowId, "invoice_party", option),
                              )
                            }
                            placeholder="Select..."
                          />
                        </td>
                        <td className="p-2">
                          <div className="flex gap-2 items-center justify-end">
                            {isDispatched ? (
                              <span className="text-green-600 font-bold text-xs bg-green-50 p-1 rounded">
                                Dispatch Done
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDispatch(row)}
                                disabled={!canDispatch || row.isDispatching || !commissionSaved}
                                aria-label={canDispatch ? "Quick dispatch this row" : "Fill required fields to dispatch"}
                                title={canDispatch ? "Quick Dispatch" : "Complete invoice no, vehicle no, and quantity"}
                                className="text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors px-2 py-1 rounded disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 text-xs font-medium bg-indigo-50"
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
                            )}
                            <button
                              type="button"
                              onClick={() => handleRecordPayment(row)}
                              disabled={!row.receiver || !commissionSaved || !isDispatched || row.isPaid}
                              aria-label="Record payment for this row"
                              title={isDispatched ? "Record payment for this shipment" : "Dispatch the row first"}
                              className="text-green-600 hover:text-green-800 hover:bg-green-50 transition-colors px-2 py-1 rounded disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 text-xs font-medium bg-green-50"
                            >
                              <CreditCard className="h-4 w-4" />
                              <span>{row.isPaid ? "Payment Done" : "Payment"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow(row)}
                              disabled={isDispatched}
                              aria-label="Remove receiver row"
                              className="text-gray-400 hover:text-red-500 transition-colors px-2 py-1 rounded disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 text-xs font-medium bg-gray-50"
                            >
                              <Trash2 className="h-4 w-4" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3 z-50">
          <button
            type="button"
            onClick={handleCloseModal}
            className="px-4 py-2 text-sm font-medium text-black hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
        </div>

        {/* ==================== DISPATCH MODAL ==================== */}
        {showDispatchModal && selectedRowForDispatch && savedDealId && (
                    <RecordLiftingModal
            isInlineDispatch
            prefillData={{
              dealId: savedDealId,
              receiverScheduleId: selectedRowForDispatch.scheduleId,
              invoiceNo: selectedRowForDispatch.invoice_no,
              vehicleNo: selectedRowForDispatch.vehicle_no,
              quantity: selectedRowForDispatch.expected_qty,
              receiverPartyId: selectedRowForDispatch.receiver?.value
                ? parseInt(selectedRowForDispatch.receiver.value, 10)
                : undefined,
              invoicePartyId: selectedRowForDispatch.invoice_party?.value
                ? parseInt(selectedRowForDispatch.invoice_party.value, 10)
                : undefined,
            }}
            onClose={() => {
              setShowDispatchModal(false);
              setSelectedRowForDispatch(null);
            }}
            onSuccess={async (dispatchResult?: DispatchSuccessPayload) => {
              const locallyUpdatedRows = rows.map((row) =>
                row.rowId === selectedRowForDispatch.rowId
                  ? {
                      ...row,
                      scheduleId: dispatchResult?.receiver_schedule ?? row.scheduleId,
                      lifted_quantity: dispatchResult?.quantity_mt ?? row.expected_qty,
                      execution_status: "DONE",
                      status: "DONE",
                      isDispatchComplete: true,
                      isDispatching: false,
                      liftingId: dispatchResult?.id ?? row.liftingId,
                    }
                  : row,
              );

              setRows(locallyUpdatedRows);
              setShowDispatchModal(false);

              if (savedDealId) {
                try {
                  await refreshDealState(savedDealId, locallyUpdatedRows);
                } catch (error) {
                  console.error("Failed to sync deal data after dispatch:", error);
                }
              }

              setSelectedRowForDispatch(null);
            }}
          />
        )}
      </div>
    </div>
  );
}




















