import { useState, type ComponentPropsWithRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

// React 19 passes the form registration ref through props.
export function PasswordField({
  label,
  className,
  ...input
}: ComponentPropsWithRef<'input'> & { label: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <input
        {...input}
        type={visible ? 'text' : 'password'}
        className={cn(
          'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-100 aria-invalid:border-rose-700 sm:text-sm',
          className,
        )}
      />
      <button
        type="button"
        aria-controls={input.id}
        aria-label={(visible ? 'Hide ' : 'Show ') + label}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 grid h-11 w-11 place-items-center rounded-lg text-slate-600 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setVisible((v) => !v)}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
