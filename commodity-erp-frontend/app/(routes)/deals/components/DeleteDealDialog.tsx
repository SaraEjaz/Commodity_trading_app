"use client";

import { AlertTriangle } from "lucide-react";

interface DeleteDealDialogProps {
  contractId: string;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteDealDialog({
  contractId,
  deleting,
  onCancel,
  onConfirm,
}: DeleteDealDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="flex items-start gap-4 border-b border-gray-200 px-6 py-5">
          <div className="rounded-full bg-red-100 p-3 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Delete Deal</h2>
            <p className="mt-1 text-sm text-gray-600">
              Are you sure you want to delete <span className="font-medium">{contractId}</span>? This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-3 bg-gray-50 px-6 py-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete Deal"}
          </button>
        </div>
      </div>
    </div>
  );
}
