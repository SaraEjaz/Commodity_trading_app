import type { Metadata } from 'next';
import './globals.css';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';

export const metadata: Metadata = {
  title: 'Commodity Trading ERP',
  description: 'Meals Trading - Contract-Based Back-to-Back Model',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-gray-50 flex h-screen overflow-hidden text-black">
        <Sidebar />
        <div className="flex flex-col flex-1 min-w-0 antialiased">
          <Navbar />
          <main className="flex-1 overflow-y-auto p-6 bg-slate-50">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
