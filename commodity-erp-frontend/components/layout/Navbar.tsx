import { User, Bell, Search } from 'lucide-react';

export default function Navbar() {
  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center text-xl font-bold tracking-tight text-slate-800">
        Commodity ERP
      </div>
      <div className="flex items-center gap-6">
        <div className="relative hidden md:block">
          <Search className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search deals..." 
            className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
          />
        </div>
        <button className="text-gray-500 hover:text-indigo-600 transition-colors">
          <Bell className="h-5 w-5" />
        </button>
        <button className="flex items-center justify-center h-8 w-8 bg-indigo-100 rounded-full text-indigo-700">
          <User className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
