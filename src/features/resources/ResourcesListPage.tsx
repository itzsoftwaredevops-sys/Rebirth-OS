import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PlusCircle } from 'lucide-react';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Card,
  EmptyState,
  Input,
  LoadingState,
} from '@/components/ui/primitives';
import { getCategoryLabel } from '@/config/categories';
import { formatEnumLabel } from '@/domain/displayLabels';
import { useAuth } from '@/features/auth/AuthContext';
import { listResources } from '@/services/resourceService';

export function ResourcesListPage() {
  const { firebaseUser, activeOrgId } = useAuth();
  const [search, setSearch] = useState('');

  const query = useQuery({
    queryKey: ['resources', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listResources({
        ownerUid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const filtered = (query.data ?? []).filter((r) =>
    `${r.title} ${r.manufacturer ?? ''} ${r.model ?? ''} ${r.city}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">My Resources</h1>
            <p className="mt-1 text-sm text-slate-600">
              Registered electronic assets scoped to your active workspace.
            </p>
          </div>
          <Link
            to="/app/resources/new"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Register Resource
          </Link>
        </div>

        <Input
          placeholder="Search resources by name, manufacturer, model, or city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {query.isLoading ? (
          <LoadingState message="Loading resources..." />
        ) : query.isError ? (
          <AlertBanner tone="error" message="Unable to load resources for this workspace." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No registered resources yet"
            description="Register your first electronic asset to run an assessment and issue a Digital Rebirth Passport."
            action={
              <Link
                to="/app/resources/new"
                className="inline-flex h-10 items-center rounded-lg bg-emerald-800 px-4 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Register Resource
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((res) => (
              <Link key={res.id} to={`/app/resources/${res.id}`} className="block">
                <Card className="h-full transition-colors hover:border-emerald-300">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{res.title}</h2>
                    <Badge tone={res.lifecycleStatus === 'RECOVERED' ? 'emerald' : 'sky'}>
                      {formatEnumLabel(res.lifecycleStatus)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {getCategoryLabel(res.categoryId)} · {formatEnumLabel(res.condition)} · Qty {res.quantity}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{res.description}</p>
                  <p className="mt-3 text-xs text-slate-500">
                    {res.city}, {res.region}, {res.countryCode}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShellLayout>
  );
}
