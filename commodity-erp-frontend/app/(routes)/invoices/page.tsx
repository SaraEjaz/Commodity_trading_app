"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleDollarSign, Eye, ReceiptText, X } from "lucide-react";
import { Toaster, toast } from "react-hot-toast";

interface InvoiceRecord {
  id: number;
  invoice_no: string;
  deal_id: number;
  deal_contract_id: string;
  lifting_date: string;
  invoice_type: "Buyer" | "Seller";
  main_buyer_name: string;
  receiver_name: string | null;
  invoice_party_name: string;
  allocated_qty: string;
  quantity: string;
  commission_amount: string;
  commission_rule_applied: string;
  amount: string;
  status: "UNPAID" | "PAID";
}

const statusClasses: Record<InvoiceRecord["status"], string> = {
  UNPAID: "bg-amber-100 text-amber-800",
  PAID: "bg-green-100 text-green-800",
};

const statusLabels: Record<InvoiceRecord["status"], string> = {
  UNPAID: "Unpaid",
  PAID: "Paid",
};

const invoiceTypeClasses: Record<InvoiceRecord["invoice_type"], string> = {
  Buyer: "bg-blue-100 text-blue-800",
  Seller: "bg-emerald-100 text-emerald-800",
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(value));

const formatMetric = (value: string) =>
  (Number.parseFloat(value || "0") || 0).toFixed(2);

const formatCurrency = (value: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2,
  }).format(Number.parseFloat(value || "0") || 0);

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("http://localhost:8000/api/meals/invoices/", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Failed to load invoices.");
      }

      const data = (await response.json()) as InvoiceRecord[];
      setInvoices(data);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchInvoices();
  }, [fetchInvoices]);

  const handleMakePayment = (invoice: InvoiceRecord) => {
    console.log("Make payment coming soon", invoice);
    toast("Payment flow coming soon.");
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <Toaster position="top-right" />

      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Invoices</h1>
          <p className="text-sm text-gray-500 mt-1">
            Review auto-generated shipment invoices and track payment readiness.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700">
          <ReceiptText className="h-4 w-4" />
          {invoices.length} invoices
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-medium whitespace-nowrap">
              <tr>
                <th className="px-6 py-4">Invoice ID</th>
                <th className="px-6 py-4">Deal ID</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Main Buyer</th>
                <th className="px-6 py-4">Invoice / Paying Party</th>
                <th className="px-6 py-4">Qty (MT)</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    No invoices have been generated yet.
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">
                      <div className="flex flex-col gap-2">
                        <span>{invoice.invoice_no}</span>
                        <span
                          className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${invoiceTypeClasses[invoice.invoice_type]}`}
                        >
                          {invoice.invoice_type} Invoice
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-700 whitespace-nowrap">
                      {invoice.deal_contract_id}
                    </td>
                    <td className="px-6 py-4 text-gray-700 whitespace-nowrap">
                      {formatDate(invoice.lifting_date)}
                    </td>
                    <td className="px-6 py-4 text-gray-700">{invoice.main_buyer_name}</td>
                    <td className="px-6 py-4 text-gray-700">{invoice.invoice_party_name}</td>
                    <td className="px-6 py-4 text-gray-700 whitespace-nowrap">
                      {formatMetric(invoice.quantity)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusClasses[invoice.status]}`}
                      >
                        {statusLabels[invoice.status]}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedInvoice(invoice)}
                          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                          View Invoice
                        </button>
                        <button
                          onClick={() => handleMakePayment(invoice)}
                          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
                        >
                          <CircleDollarSign className="h-4 w-4" />
                          Make Payment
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

      {selectedInvoice ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {selectedInvoice.invoice_no} ({selectedInvoice.invoice_type} Commission)
                </h2>
                <p className="text-sm text-gray-500">
                  Auto-generated from lifting on {formatDate(selectedInvoice.lifting_date)}
                </p>
              </div>
              <button
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice details"
                title="Close invoice details"
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 px-6 py-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Deal Context
                    </p>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${invoiceTypeClasses[selectedInvoice.invoice_type]}`}
                    >
                      {selectedInvoice.invoice_type} Invoice
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Deal
                    </p>
                    <p className="mt-1 text-sm text-gray-900">{selectedInvoice.deal_contract_id}</p>
                    <p className="text-xs text-gray-500">Internal Deal ID: {selectedInvoice.deal_id}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Main Buyer
                    </p>
                    <p className="mt-1 text-sm text-gray-900">{selectedInvoice.main_buyer_name}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Receiver
                    </p>
                    <p className="mt-1 text-sm text-gray-900">
                      {selectedInvoice.receiver_name ?? "Direct buyer dispatch"}
                    </p>
                  </div>
                </div>

                <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Billed To
                    </p>
                    <p className="mt-1 text-sm text-gray-900">{selectedInvoice.invoice_party_name}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Lifting Quantity
                    </p>
                    <p className="mt-1 text-sm text-gray-900">{formatMetric(selectedInvoice.quantity)} MT</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Invoice Amount
                    </p>
                    <p className="mt-1 text-sm text-gray-900">{formatCurrency(selectedInvoice.amount)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Status
                    </p>
                    <span
                      className={`mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusClasses[selectedInvoice.status]}`}
                    >
                      {statusLabels[selectedInvoice.status]}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-5 md:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                    Deal & Commission Details
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Original Allocated Qty
                  </p>
                  <p className="mt-1 text-sm text-gray-900">
                    {formatMetric(selectedInvoice.allocated_qty)} MT
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Commission Rule
                  </p>
                  <p className="mt-1 text-sm text-gray-900">
                    {selectedInvoice.commission_rule_applied}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Commission Charged
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-900">
                    {formatCurrency(selectedInvoice.commission_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Quantity Lifted
                  </p>
                  <p className="mt-1 text-sm text-gray-900">{formatMetric(selectedInvoice.quantity)} MT</p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4">
              <button
                onClick={() => setSelectedInvoice(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-white transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => handleMakePayment(selectedInvoice)}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
              >
                Make Payment
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
