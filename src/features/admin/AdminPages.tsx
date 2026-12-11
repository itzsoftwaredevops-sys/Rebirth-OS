import { AdminShellLayout } from '@/components/layout/AdminShellLayout';
import { Badge, Card } from '@/components/ui/primitives';

export function AdminModulePage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <AdminShellLayout>
      <Card>
        <Badge tone="amber">Database-Enforced Admin Access</Badge>
        <h1 className="mt-3 text-xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{description}</p>
      </Card>
    </AdminShellLayout>
  );
}
