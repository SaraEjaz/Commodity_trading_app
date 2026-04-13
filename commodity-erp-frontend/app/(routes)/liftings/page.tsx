"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import { ChevronDown, ChevronRight, Truck } from "lucide-react";

import { readErrorPayload } from "@/lib/api";
import RecordLiftingModal from "./components/RecordLiftingModal";

interface ReceiverScheduleContext {
  id: number;
  receiver_name: string;
  expected_qty: string;
  lifted_quantity: string;
  remaining_qty: string;
  execution_status: "PENDING" | "PARTIAL" | "DONE";
}

interface DealContext {
  id: number;
  contract_id: string;
  buyer_name: string;
  total_qty: string;
  lifted_quantity: string;
  remaining_qty: string;
  execution_status: "PENDING" | "PARTIAL" | "DONE";
  receiver_schedules: ReceiverScheduleContext[];
}

const statusBadgeClasses: Record<DealContext["execution_status"], string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PARTIAL: "bg-blue-100 text-blue-800",
  DONE: "bg-green-100 text-green-800",
};

const statusLabels: Record<DealContext["execution_status"], string> = {
  PENDING: "Pending",
  PARTIAL: "Partial",
  DONE: "Completed",
};

const formatMetric = (value: string) =>
  (Number.parseFloat(value || "0") || 0).toFixed(2);

export default function LiftingsPage() {
  const [deals, setDeals] = useState<DealContext[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expandedDeals, setExpandedDeals] = useState<Set<number>>(new Set());

  const fetchLiftingsContext = useCallback(async (showLoadingState = true) => {
    if (showLoadingState) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    try {
      const response = await fetch("http://localhost:8000/api/meals/deals/", {
        cache: "no-store",
      });

      if (!response.ok) {
        const errorBody = await readErrorPayload(response);
        console.error("Failed to load lifting dashboard:", response.status, errorBody);
        throw new Error(`Failed to load lifting dashboard (${response.status}).`);
      }

      const data = (await response.json()) as DealContext[];
      setDeals(data);
    } catch (error) {
      console.error("Failed to fetch liftings:", error);
      toast.error("Failed to load lifting dashboard.");
    } finally {
      if (showLoadingState) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchLiftingsContext();
  }, [fetchLiftingsContext]);

  const toggleExpand = (dealId: number) => {
    setExpandedDeals((current) => {
      const next = new Set(current);
      if (next.has(dealId)) {
        next.delete(dealId);
      } else {
        next.add(dealId);
      }
      return next;
    });
  };

  const handleLiftingSuccess = async () => {
    await fetchLiftingsContext(false);
    setIsModalOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Toaster position="top-right" />
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Execution & Dispatch Dashboard
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Track physical liftings, monitor fulfillment, and audit auto-generated invoices.
          </p>
          {refreshing ? (
            <p className="text-xs text-indigo-600 mt-2 font-medium">
              Syncing latest dispatch metrics...
            </p>
          ) : null}
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm"
        >
          <Truck className="h-4 w-4" />
          Record Lifting
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-medium whitespace-nowrap">
              <tr>
                <th className="px-4 py-3 w-10"></th>
                <th className="px-6 py-4">Contract ID</th>
                <th className="px-6 py-4">Principal Buyer</th>
                <th className="px-6 py-4">Total Qty (MT)</th>
                <th className="px-6 py-4">Lifted (MT)</th>
                <th className="px-6 py-4">Execution Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    Loading fulfillment data...
                  </td>
                </tr>
              ) : deals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    No deals found.
                  </td>
                </tr>
              ) : (
                deals.map((deal) => (
                  <React.Fragment key={deal.id}>
                    <tr
                      onClick={() => toggleExpand(deal.id)}
                      className="hover:bg-gray-50 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-4 text-gray-400 group-hover:text-indigo-600">
                        {expandedDeals.has(deal.id) ? (
                          <ChevronDown className="h-5 w-5" />
                        ) : (
                          <ChevronRight className="h-5 w-5" />
                        )}
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">
                        {deal.contract_id}
                      </td>
                      <td className="px-6 py-4 text-gray-700">{deal.buyer_name}</td>
                      <td className="px-6 py-4 text-gray-700 whitespace-nowrap">
                        {formatMetric(deal.total_qty)}
                      </td>
                      <td className="px-6 py-4 font-medium text-indigo-700 whitespace-nowrap">
                        {formatMetric(deal.lifted_quantity)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClasses[deal.execution_status]}`}
                        >
                          {statusLabels[deal.execution_status]}
                        </span>
                      </td>
                    </tr>

                    {expandedDeals.has(deal.id) ? (
                      <tr className="bg-slate-50/50">
                        <td colSpan={6} className="p-0 border-b border-gray-100">
                          <div className="pl-14 pr-6 py-4">
                            {deal.receiver_schedules.length > 0 ? (
                              <div className="space-y-4">
                                {deal.receiver_schedules.map((schedule) => (
                                  <div
                                    key={schedule.id}
                                    className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm"
                                  >
                                    <div className="bg-gray-50 px-4 py-3 border-b border-gray-100 flex flex-col gap-3 text-sm text-gray-700 md:flex-row md:items-center md:justify-between">
                                      <div>
                                        <span className="font-semibold text-gray-900">Receiver:</span>{" "}
                                        {schedule.receiver_name}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-3 text-xs md:justify-end">
                                        <span>
                                          Allocated:{" "}
                                          <strong>{formatMetric(schedule.expected_qty)} MT</strong>
                                        </span>
                                        <span>
                                          Lifted:{" "}
                                          <strong className="text-indigo-600">
                                            {formatMetric(schedule.lifted_quantity)} MT
                                          </strong>
                                        </span>
                                        <span>
                                          Remaining:{" "}
                                          <strong className="text-amber-700">
                                            {formatMetric(schedule.remaining_qty)} MT
                                          </strong>
                                        </span>
                                        <span
                                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold ${statusBadgeClasses[schedule.execution_status]}`}
                                        >
                                          {statusLabels[schedule.execution_status]}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm text-sm text-gray-600">
                                Direct buyer dispatches roll up at the deal level for this contract.
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen ? (
        <RecordLiftingModal
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleLiftingSuccess}
        />
      ) : null}
    </div>
  );
}
