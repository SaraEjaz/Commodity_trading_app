import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import Link from 'next/link';

export default async function DealDetailsPage(
  props: {
    params: Promise<{ id: string }>
  }
) {
  const params = await props.params;
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/deals" className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">{params.id}</h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800 border border-green-200">
                ACTIVE
              </span>
            </div>
            <p className="text-sm text-gray-500 mt-1">Back-to-back Deal Execution Plan</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm">
            <Edit className="h-4 w-4" /> Edit
          </button>
          <button className="flex items-center gap-2 bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 rounded-lg text-sm font-medium transition-colors border border-red-100">
            <Trash2 className="h-4 w-4" /> Cancel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          {/* Party Info Card */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4 border-b pb-2">Contract Parties</h2>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-xs text-gray-400 mb-1">Seller (Supplier)</p>
                <p className="font-medium text-gray-900">Agri Corp Ltd</p>
                <p className="text-sm text-gray-500">NTN: 1234567-8</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">Principal Buyer</p>
                <p className="font-medium text-gray-900">Poultry Farms Inc</p>
                <p className="text-sm text-gray-500">NTN: 8765432-1</p>
              </div>
            </div>
          </section>

          {/* Liftings / Deliveries Table */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-base font-semibold text-gray-900">Dispatch Log (Liftings)</h2>
              <button className="text-sm text-indigo-600 font-medium hover:text-indigo-700">Add Dispatch</button>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-medium">
                <tr>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Vehicle</th>
                  <th className="px-6 py-3">Receiver</th>
                  <th className="px-6 py-3 text-right">Qty Lifted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                <tr className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-3">Today</td>
                  <td className="px-6 py-3">TK-4921</td>
                  <td className="px-6 py-3">Farm Branch A</td>
                  <td className="px-6 py-3 font-medium text-green-600 text-right">25.00 MT</td>
                </tr>
                <tr className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-3">Yesterday</td>
                  <td className="px-6 py-3">TK-1084</td>
                  <td className="px-6 py-3">Farm Branch B</td>
                  <td className="px-6 py-3 font-medium text-green-600 text-right">30.00 MT</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>

        {/* Right Sidebar - Summary & Commission */}
        <div className="space-y-6">
          <section className="bg-gradient-to-br from-indigo-50 to-white rounded-xl shadow-sm border border-indigo-100 p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-800 mb-4">Deal Summary</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-indigo-100 pb-2">
                <span className="text-gray-500">Commodity</span>
                <span className="font-medium text-gray-900">Soybean Meal</span>
              </div>
              <div className="flex justify-between border-b border-indigo-100 pb-2">
                <span className="text-gray-500">Contract Rate</span>
                <span className="font-medium text-gray-900">Rs. 150,000 / MT</span>
              </div>
              <div className="flex justify-between border-b border-indigo-100 pb-2">
                <span className="text-gray-500">Total Qty</span>
                <span className="font-medium text-gray-900">500.00 MT</span>
              </div>
              <div className="flex justify-between border-b border-indigo-100 pb-2">
                <span className="text-gray-500">Lifted Qty</span>
                <span className="font-medium text-green-600">55.00 MT</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="font-medium text-gray-700">Remaining</span>
                <span className="font-bold text-red-500">445.00 MT</span>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4 border-b pb-2">Commission Exposure</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Rule</span>
                <span className="font-medium text-gray-900">Rs. 100 / MT</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Accrued (on Lifted)</span>
                <span className="font-medium text-indigo-600">Rs. 5,500</span>
              </div>
              <div className="flex justify-between pt-2 border-t mt-2">
                <span className="font-medium text-gray-700">Expected Total</span>
                <span className="font-bold text-gray-900">Rs. 50,000</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
