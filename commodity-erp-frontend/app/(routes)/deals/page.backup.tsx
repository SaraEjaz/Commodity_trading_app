"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Edit3, FilePlus2, Trash2 } from "lucide-react";
import { Toaster, toast } from "react-hot-toast";

import { readErrorPayload } from "@/lib/api";

import CreateDealModal from "./components/CreateDealModal";
import DeleteDealDialog from "./components/DeleteDealDialog";
import type { DealRecord } from "./types";

const formatMetric = (value: string | number) =>
  (Number.parseFloat(String(value)) || 0).toFixed(2);

export default function DealsPage() {
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [dealBeingEdited, setDealBeingEdited] = useState<DealRecord | null>(null);
  const [dealBeingDeleted, setDealBeingDeleted] = useState<DealRecord | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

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
                  <td colSpan={9} className="px-6 py-8 text-center text-gray-500">
                    Loading deals...
                  </td>
                </tr>
              ) : deals.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-gray-500">
                    No deals found. Create one.
                  </td>
                </tr>
              ) : (
                deals.map((deal) => (
                  <tr key={deal.id} className="hover:bg-gray-50 transition-colors">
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
                ))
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
