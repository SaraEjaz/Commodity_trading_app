"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Edit3, FilePlus2, Trash2, ChevronRight, ChevronDown } from "lucide-react";
import { Toaster, toast } from "react-hot-toast";

import { readErrorPayload } from "@/lib/api";

import CreateDealModal from "./components/CreateDealModal";
import DeleteDealDialog from "./components/DeleteDealDialog";
import type { DealRecord } from "./types";

const formatMetric = (value: string | number) =>
  (Number.parseFloat(String(value)) || 0).toFixed(2);

const getStatusBadge = (status: string) => {
  switch (status) {
    case "DONE":
      return { bg: "bg-green-100", text: "text-green-800", label: "Dispatched" };
    case "PARTIAL":
      return { bg: "bg-amber-100", text: "text-amber-800", label: "Partial" };
    case "PENDING":
      return { bg: "bg-slate-100", text: "text-slate-800", label: "Pending" };
    default:
      return { bg: "bg-gray-100", text: "text-gray-800", label: status };
  }
};

type DealLiftingRecord = {
  id?: number;
  receiver_name?: string | null;
  quantity_mt?: string | number | null;
  invoice_no?: string | null;
  status?: string | null;
  execution_status?: string | null;
  receiver_schedule?:
    | number
    | {
        id?: number;
      }
    | null;
  receiver_schedule_id?: number | null;
};

type DealExecutionRow = {
  key: string;
  receiverName: string;
  expectedQty: string | number;
  liftedQty: string | number;
  invoiceNo: string | null;
  status: string;
};

const getScheduleIdFromLifting = (lifting: DealLiftingRecord) => {
  if (typeof lifting.receiver_schedule === "number") {
    return lifting.receiver_schedule;
  }

  if (
    lifting.receiver_schedule &&
    typeof lifting.receiver_schedule === "object" &&
    typeof lifting.receiver_schedule.id === "number"
  ) {
    return lifting.receiver_schedule.id;
  }

  return lifting.receiver_schedule_id ?? null;
};

const getDealExecutionRows = (
  deal: DealRecord & {
    liftings?: DealLiftingRecord[];
  },
): DealExecutionRow[] => {
  const liftings = Array.isArray(deal.liftings) ? deal.liftings : [];
  const receiverSchedules = Array.isArray(deal.receiver_schedules) ? deal.receiver_schedules : [];

  if (receiverSchedules.length > 0) {
    const latestLiftingByScheduleId = new Map<number, DealLiftingRecord>();

    liftings.forEach((lifting) => {
      const scheduleId = getScheduleIdFromLifting(lifting);
      if (scheduleId !== null) {
        latestLiftingByScheduleId.set(scheduleId, lifting);
      }
    });

    return receiverSchedules.map((schedule, index) => {
      const matchingLifting = latestLiftingByScheduleId.get(schedule.id);
      return {
        key: `schedule-${schedule.id ?? index}`,
        receiverName: schedule.receiver_name,
        expectedQty: schedule.expected_qty,
        liftedQty: matchingLifting?.quantity_mt ?? schedule.lifted_quantity,
        invoiceNo: matchingLifting?.invoice_no ?? schedule.invoice_no ?? null,
        status:
          matchingLifting?.execution_status ??
          matchingLifting?.status ??
          schedule.execution_status ??
          "PENDING",
      };
    });
  }

  if (liftings.length > 0) {
    return liftings.map((lifting, index) => ({
      key: `lifting-${lifting.id ?? index}`,
      receiverName: lifting.receiver_name ?? "Receiver",
      expectedQty: lifting.quantity_mt ?? "0.00",
      liftedQty: lifting.quantity_mt ?? "0.00",
      invoiceNo: lifting.invoice_no ?? null,
      status: lifting.execution_status ?? lifting.status ?? "DONE",
    }));
  }

  return [];
};

export default function DealsPage() {
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [dealBeingEdited, setDealBeingEdited] = useState<DealRecord | null>(null);
  const [dealBeingDeleted, setDealBeingDeleted] = useState<DealRecord | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [expandedDeals, setExpandedDeals] = useState<Set<number>>(new Set());

  const fetchDeals = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("http://localhost:8000/api/meals/deals/", {
        cache: "no-store",
      });

      if (!response.ok) {
        const errorBody = await readErrorPayload(response);
        console.error("Failed to fetch deals:", response.status, errorBody);
        toast.error("Failed to load deals. Check backend server.");
        return;
      }

      const data = (await response.json()) as DealRecord[];
      setDeals(data);
    } catch (error) {
      console.error("Failed to fetch deals:", error);
      toast.error("Failed to load deals. Check backend server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDeals();
  }, [fetchDeals]);

  const handleDealSaved = async () => {
    await fetchDeals();
    setIsCreateModalOpen(false);
    setDealBeingEdited(null);
  };

  const handleDeleteDeal = async () => {
    if (!dealBeingDeleted) {
      return;
    }

    const liftedQty = Number.parseFloat(dealBeingDeleted.lifted_quantity) || 0;
    const hasReceivers =
      Array.isArray(dealBeingDeleted.receiver_schedules) &&
      dealBeingDeleted.receiver_schedules.length > 0;

    if (liftedQty > 0 || hasReceivers) {
      toast.error("Cannot delete a deal that has already been partially or fully dispatched.");
      setDealBeingDeleted(null);
      return;
    }

    setDeleteSubmitting(true);

    try {
      const response = await fetch(
        `http://localhost:8000/api/meals/deals/${dealBeingDeleted.id}/`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        const errorBody = await readErrorPayload(response);
        console.error("Deal delete API error:", response.status, errorBody);
        toast.error(errorBody);
        return;
      }

      toast.success("Deal deleted successfully.");
      await fetchDeals();
      setDealBeingDeleted(null);
    } catch (error) {
      console.error("Failed to delete deal:", error);
      toast.error("Network error deleting deal.");
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const toggleExpandDeal = (dealId: number) => {
    setExpandedDeals((current) => {
      const newSet = new Set(current);
      if (newSet.has(dealId)) {
        newSet.delete(dealId);
      } else {
        newSet.add(dealId);
      }
      return newSet;
    });
  };

  const isExpanded = (dealId: number) => expandedDeals.has(dealId);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Toaster position="top-right" />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Deals</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage back-to-back deals and monitor execution.
          </p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm"
        >
          <FilePlus2 className="h-4 w-4" />
          New Deal
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-medium whitespace-nowrap">
              <tr>
                <th className="px-6 py-4 w-8"></th>
                <th className="px-6 py-4">Contract ID</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Commodity</th>
                <th className="px-6 py-4">Seller</th>
                <th className="px-6 py-4">Buyer</th>
                <th className="px-6 py-4">Total Qty (MT)</th>
                <th className="px-6 py-4">Remaining (MT)</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-6 py-8 text-center text-gray-500">
                    Loading deals...
                  </td>
                </tr>
              ) : deals.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-8 text-center text-gray-500">
                    No deals found. Create one.
                  </td>
                </tr>
              ) : (
                deals.map((deal) => {
                  const expanded = isExpanded(deal.id);
                  const executionRows = getDealExecutionRows(deal);

                  return (
                    <React.Fragment key={deal.id}>
                      <tr className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <button
                            onClick={() => toggleExpandDeal(deal.id)}
                            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
                            title={expanded ? "Collapse receivers" : "Expand receivers"}
                          >
                            {expanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                        </td>
                        <td className="px-6 py-4 font-medium text-indigo-600 whitespace-nowrap">
                          <Link href={`/deals/${deal.contract_id}`}>{deal.contract_id}</Link>
                        </td>
                        <td className="px-6 py-4 text-gray-700 whitespace-nowrap">{deal.deal_date}</td>
                        <td className="px-6 py-4 text-gray-700 whitespace-nowrap">
                          {deal.commodity_name}
                        </td>
                        <td className="px-6 py-4 text-gray-700">{deal.seller_name}</td>
                        <td className="px-6 py-4 text-gray-700">{deal.buyer_name}</td>
                        <td className="px-6 py-4 font-medium text-gray-700 whitespace-nowrap">
                          {formatMetric(deal.total_qty)}
                        </td>
                        <td className="px-6 py-4 font-medium text-amber-600 whitespace-nowrap">
                          {formatMetric(deal.remaining_qty)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              deal.status === "OPEN"
                                ? "bg-green-100 text-green-800"
                                : deal.status === "PARTIAL"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-gray-100 text-gray-800"
                            }`}
                          >
                            {deal.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setDealBeingEdited(deal)}
                              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                            >
                              <Edit3 className="h-4 w-4" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDealBeingDeleted(deal)}
                              className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>

                      {expanded ? (
                        <tr className="bg-slate-50">
                          <td colSpan={10} className="px-6 py-4">
                            {executionRows.length > 0 ? (
                              <div className="space-y-2">
                                <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                                  Receiver Execution Status
                                </h4>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-xs text-left bg-white border border-slate-200 rounded">
                                    <thead className="bg-slate-100 border-b border-slate-200">
                                      <tr>
                                        <th className="px-4 py-2 font-medium text-slate-600">Receiver Name</th>
                                        <th className="px-4 py-2 font-medium text-slate-600">Expected Qty</th>
                                        <th className="px-4 py-2 font-medium text-slate-600">Lifted Qty</th>
                                        <th className="px-4 py-2 font-medium text-slate-600">Invoice No</th>
                                        <th className="px-4 py-2 font-medium text-slate-600">Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {executionRows.map((row) => {
                                        const dispatchStatus = getStatusBadge(row.status);

                                        return (
                                          <tr key={row.key} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-2 font-medium text-slate-900">
                                              {row.receiverName}
                                            </td>
                                            <td className="px-4 py-2 text-slate-700">
                                              {formatMetric(row.expectedQty)} {deal.unit || "MT"}
                                            </td>
                                            <td className="px-4 py-2 text-slate-700">
                                              {formatMetric(row.liftedQty)} {deal.unit || "MT"}
                                            </td>
                                            <td className="px-4 py-2 text-slate-700">
                                              {row.invoiceNo ? (
                                                <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">
                                                  {row.invoiceNo}
                                                </code>
                                              ) : (
                                                <span className="text-slate-400 italic">--</span>
                                              )}
                                            </td>
                                            <td className="px-4 py-2">
                                              <span
                                                className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${dispatchStatus.bg} ${dispatchStatus.text}`}
                                              >
                                                {dispatchStatus.label}
                                              </span>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center py-8">
                                <p className="text-sm text-slate-500 italic">
                                  No receivers added yet. Edit this deal to add receivers.
                                </p>
                              </div>
                            )}
                          </td>
                        </tr>
                      ) : null}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isCreateModalOpen ? (
        <CreateDealModal
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={handleDealSaved}
        />
      ) : null}

      {dealBeingEdited ? (
        <CreateDealModal
          mode="edit"
          initialDeal={dealBeingEdited}
          onClose={() => setDealBeingEdited(null)}
          onSuccess={handleDealSaved}
        />
      ) : null}

      {dealBeingDeleted ? (
        <DeleteDealDialog
          contractId={dealBeingDeleted.contract_id}
          deleting={deleteSubmitting}
          onCancel={() => setDealBeingDeleted(null)}
          onConfirm={handleDeleteDeal}
        />
      ) : null}
    </div>
  );
}
