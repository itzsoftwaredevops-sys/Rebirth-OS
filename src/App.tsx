import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ShieldCheck, Recycle, QrCode, Store } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function FoundationShell() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-800 text-white">
              <Recycle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900">REBIRTH OS</p>
              <p className="text-xs text-slate-500">Byzantine Nexus NG</p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            Phase 3 Architecture Foundation
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            SDG 12 · Circular Economy Operating Platform
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">
            Give Resources Another Life.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Modular monolith architecture initialized with TypeScript strict mode, Cloud Firestore
            multi-tenant security rules, ISO currency handling, lifecycle state machines, and
            tamper-evident Digital Rebirth Passport foundations.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: QrCode,
              title: 'Digital Rebirth Passport',
              desc: 'REB-COUNTRY-YEAR-UNIQUEID identifiers with SHA-256 event chaining.',
            },
            {
              icon: ShieldCheck,
              title: 'Database-Enforced RBAC',
              desc: '10 roles with organisation-scoped multi-tenant Firestore security rules.',
            },
            {
              icon: Recycle,
              title: 'Lifecycle State Machine',
              desc: 'Validated transitions from REGISTERED through RECOVERED.',
            },
            {
              icon: Store,
              title: 'Circular Marketplace',
              desc: 'ISO currency minor units and transparent partner matching foundation.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <Icon className="h-5 w-5 text-emerald-700" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">{title}</h2>
              <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<FoundationShell />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
