// Hover-expandable collapsible rail with keyboard focus support and mobile drawer.
export function connectRail(root: HTMLElement) {
  const side = root.querySelector<HTMLElement>('.rb-side')!;
  const open = root.querySelector<HTMLButtonElement>('.rb-menu')!;
  const close = side.querySelector<HTMLButtonElement>('.rb-close')!;
  const stage = root.querySelector<HTMLElement>('.rb-stage')!;
  const main = root.querySelector<HTMLElement>('#rb-main');
  const scrim = root.querySelector<HTMLButtonElement>('.rb-scrim')!;
  const desktop =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)')
      : ({
          matches: true,
          addEventListener: () => {},
          removeEventListener: () => {},
        } as unknown as MediaQueryList);
  const events = new AbortController();
  const options = { signal: events.signal };
  let peek = false;
  let focus = false;
  let drawer = false;
  let suppress = false;

  function setInert(el: HTMLElement, value: boolean) {
    try {
      (el as HTMLElement & { inert?: boolean }).inert = value;
    } catch {
      /* JSDOM compatibility */
    }
    if (value) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }

  function render() {
    const mobile = !desktop.matches;
    const modal = mobile && drawer;
    root.dataset.wide = String(mobile ? drawer : !suppress && (focus || peek));
    setInert(side, mobile && !drawer);
    setInert(stage, modal);
    if (modal) {
      side.setAttribute('role', 'dialog');
      side.setAttribute('aria-modal', 'true');
    } else {
      side.removeAttribute('role');
      side.removeAttribute('aria-modal');
    }
    open.setAttribute('aria-expanded', String(modal));
  }

  function dismiss() {
    const restore = drawer;
    drawer = peek = focus = false;
    suppress = true;
    render();
    if (restore) open.focus();
  }

  side.addEventListener(
    'pointerenter',
    (e) => {
      if (e.pointerType === 'touch' || !desktop.matches) return;
      peek = true;
      suppress = false;
      render();
    },
    options,
  );
  side.addEventListener(
    'pointerleave',
    () => {
      peek = false;
      suppress = false;
      render();
    },
    options,
  );
  side.addEventListener(
    'focusin',
    (e) => {
      if (desktop.matches && e.target instanceof HTMLElement) {
        let isFocusVisible = false;
        try {
          isFocusVisible = e.target.matches(':focus-visible');
        } catch {
          isFocusVisible = true;
        }
        if (isFocusVisible) {
          focus = true;
          suppress = false;
          render();
        }
      }
    },
    options,
  );
  side.addEventListener(
    'focusout',
    (e) => {
      if (!side.contains(e.relatedTarget as Node | null)) {
        focus = false;
        render();
      }
    },
    options,
  );
  open.addEventListener(
    'click',
    () => {
      drawer = true;
      render();
      close.focus();
    },
    options,
  );
  for (const button of [close, scrim]) button.addEventListener('click', dismiss, options);
  side.addEventListener(
    'click',
    (e) => {
      if (e.target instanceof Element && e.target.closest('a') && drawer) dismiss();
    },
    options,
  );
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && (drawer || focus || peek)) {
        e.preventDefault();
        if (!drawer && side.contains(document.activeElement)) {
          main?.focus();
        }
        dismiss();
      }
      if (e.key !== 'Tab' || !drawer) return;
      const items = Array.from(
        side.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],select:not(:disabled)'),
      ).filter((el) => el.getClientRects().length);
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    options,
  );

  const onBreakpointChange = () => {
    const within = side.contains(document.activeElement) || document.activeElement === open;
    drawer = peek = focus = suppress = false;
    render();
    if (within) (desktop.matches ? main : open)?.focus();
  };
  if (typeof desktop.addEventListener === 'function') {
    desktop.addEventListener('change', onBreakpointChange, options);
  }

  render();
  return () => events.abort();
}
