import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Recycle, X } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

const PUBLIC_NAV = [
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/solutions', label: 'Solutions' },
  { to: '/marketplace', label: 'Marketplace' },
  { to: '/impact', label: 'Impact' },
  { to: '/partners', label: 'Partners' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
];

export function PublicLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { firebaseUser } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-800 text-white">
              <Recycle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-slate-900">
                REBIRTH OS
              </span>
              <span className="block text-[11px] text-slate-500">Byzantine Nexus NG</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
            {PUBLIC_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            {firebaseUser ? (
              <Link
                to="/app"
                className="inline-flex h-9 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/auth/login"
                  className="inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sign in
                </Link>
                <Link
                  to="/auth/register"
                  className="inline-flex h-9 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1">
              {PUBLIC_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-md px-3 py-2 text-sm font-medium',
                      isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3">
                {firebaseUser ? (
                  <Link
                    to="/app"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white"
                  >
                    Open Dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/auth/login"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 text-sm font-medium text-slate-800"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/auth/register"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-800 text-sm font-medium text-white"
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-white">
                <Recycle className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold text-slate-900">REBIRTH OS</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600">
              Give Resources Another Life. A circular-economy operating platform by Byzantine
              Nexus NG advancing SDG 12 through traceable electronics recovery.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Platform
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link to="/how-it-works" className="hover:text-emerald-800">How It Works</Link></li>
              <li><Link to="/solutions" className="hover:text-emerald-800">Solutions</Link></li>
              <li><Link to="/marketplace" className="hover:text-emerald-800">Circular Marketplace</Link></li>
              <li><Link to="/impact" className="hover:text-emerald-800">Impact Methodology</Link></li>
              <li><Link to="/partners" className="hover:text-emerald-800">Partner With Us</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Company & Legal
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link to="/about" className="hover:text-emerald-800">About</Link></li>
              <li><Link to="/pricing" className="hover:text-emerald-800">Pricing</Link></li>
              <li><Link to="/faq" className="hover:text-emerald-800">FAQ</Link></li>
              <li><Link to="/contact" className="hover:text-emerald-800">Contact</Link></li>
              <li><Link to="/privacy" className="hover:text-emerald-800">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-emerald-800">Terms of Service</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
          © {new Date().getUTCFullYear()} Byzantine Nexus NG · REBIRTH OS. All environmental claims
          require documented evidence.
        </div>
      </footer>
    </div>
  );
}
