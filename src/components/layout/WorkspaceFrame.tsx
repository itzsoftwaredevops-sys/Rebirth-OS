import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigationType } from 'react-router-dom';
import { Menu, Pin, PinOff, X, type LucideIcon } from 'lucide-react';
import { connectRail } from './rail';
import './workspace.css';

export type WorkspaceNavLink = {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
};

type Props = {
  area: 'app' | 'admin';
  links: readonly WorkspaceNavLink[];
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
};

export function WorkspaceFrame({ area, links, header, footer, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => connectRail(root.current!, area), [area]);

  const key = pathname;
  useEffect(() => {
    const panel = root.current?.querySelector('main');
    if (!panel) return;
    const storageKey = `rebirth.scroll.${key}`;
    const onScroll = () => {
      try {
        sessionStorage.setItem(storageKey, String(panel.scrollTop));
      } catch {
        /* Storage may be unavailable */
      }
    };
    panel.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      panel.removeEventListener('scroll', onScroll);
    };
  }, [key]);

  useEffect(() => {
    const panel = root.current?.querySelector('main');
    if (panel) {
      if (navigationType === 'POP') {
        try {
          panel.scrollTop = Number(sessionStorage.getItem(`rebirth.scroll.${key}`) ?? '0') || 0;
        } catch {
          panel.scrollTop = 0;
        }
      } else {
        panel.scrollTop = 0;
      }
    }
    const activeLink = root.current?.querySelector<HTMLElement>('nav a[aria-current="page"]');
    if (activeLink && typeof activeLink.scrollIntoView === 'function') {
      activeLink.scrollIntoView({ block: 'nearest' });
    }
  }, [pathname, key, navigationType]);

  const name = area === 'app' ? 'Application navigation' : 'Administrative navigation';
  const homePath = area === 'admin' ? '/admin' : '/app';

  return (
    <div ref={root} className="rb-shell">
      <a className="rb-skip" href="#rb-main">
        Skip to content
      </a>
      <button aria-label="Dismiss menu" type="button" className="rb-scrim" tabIndex={-1} />
      <aside className="rb-side" id="rb-navigation" aria-label={name}>
        <div className="rb-top">
          <button type="button" className="rb-pin" aria-label="Pin navigation">
            <Pin aria-hidden="true" />
            <PinOff aria-hidden="true" />
          </button>
          <span className="rb-label rb-brand">
            <span className="rb-brand-mark">
              <img
                src="/brand/rebirth-os-icon.webp"
                alt=""
                aria-hidden="true"
                width={256}
                height={256}
              />
            </span>
            <strong>REBIRTH OS{area === 'admin' ? ' Admin' : ''}</strong>
          </span>
          <button type="button" className="rb-close" aria-label="Close navigation">
            <X />
          </button>
        </div>
        <nav aria-label={name}>
          {links.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              end={end || (to === '/app/resources' && pathname.replace(/\/$/, '') === '/app/resources/new')}
            >
              <Icon aria-hidden="true" />
              <span className="rb-label">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="rb-foot">{footer}</div>
      </aside>
      <div className="rb-stage">
        <header className="rb-head">
          <button
            type="button"
            aria-controls="rb-navigation"
            aria-label="Open navigation menu"
            className="rb-menu"
          >
            <Menu />
          </button>
          <Link
            to={homePath}
            className="rb-head-brand"
            aria-label={area === 'admin' ? 'REBIRTH OS Admin Home' : 'REBIRTH OS Workspace Home'}
          >
            <img
              src="/brand/rebirth-os-icon.webp"
              alt=""
              aria-hidden="true"
              width={256}
              height={256}
            />
          </Link>
          {header}
        </header>
        <main tabIndex={-1} id="rb-main">
          <div className="rb-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
