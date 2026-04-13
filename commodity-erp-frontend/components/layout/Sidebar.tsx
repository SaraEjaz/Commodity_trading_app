"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Handshake, Truck, ReceiptText, Landmark, Banknote, LineChart, Settings } from "lucide-react";

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Deals', href: '/deals', icon: Handshake },
  { name: 'Dispatches (Liftings)', href: '/liftings', icon: Truck },
  { name: 'Invoices', href: '/invoices', icon: ReceiptText },
  { name: 'Commission', href: '/commission', icon: Landmark },
  { name: 'Payments', href: '/payments', icon: Banknote },
  { name: 'Reports', href: '/reports', icon: LineChart },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
      <div className="p-6">
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
          Meals Trading
        </h2>
        <nav className="flex flex-col gap-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <item.icon className={`h-5 w-5 ${isActive ? 'text-indigo-200' : 'text-slate-400'}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
