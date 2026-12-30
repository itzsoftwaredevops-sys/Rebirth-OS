import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
} from '@/components/ui/primitives';
import { formatMinorCurrency } from '@/domain/currency';
import { formatEnumLabel } from '@/domain/displayLabels';
import { TRANSACTION_STATUS_TRANSITIONS } from '@/domain/lifecycle';
import type { MarketplaceTransaction, MarketplaceTransactionStatus } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import {
  listTransactions,
  reportDispute,
  transitionTransaction,
} from '@/services/marketplaceService';

export function TransactionsPage() {
  const { firebaseUser, activeOrgId } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const query = useQuery({
    queryKey: ['transactions', activeOrgId ?? firebaseUser?.uid],
    queryFn: () =>
      listTransactions({
        uid: firebaseUser!.uid,
        organisationId: activeOrgId,
      }),
    enabled: Boolean(firebaseUser?.uid),
  });

  const handleTransition = async (
    tx: MarketplaceTransaction,
    nextStatus: MarketplaceTransactionStatus,
  ) => {
    if (!firebaseUser) return;
    setFeedback(null);
    try {
      await transitionTransaction({
        transaction: tx,
        nextStatus,
        actorUid: firebaseUser.uid,
      });
      if (nextStatus === 'DISPUTED') {
        await reportDispute({
          reporterUid: firebaseUser.uid,
          organisationId: tx.organisationId,
          transactionId: tx.id,
          reason: 'Transaction flagged as disputed by participant.',
        });
      }
      await queryClient.invalidateQueries({
        queryKey: ['transactions', activeOrgId ?? firebaseUser.uid],
      });
      setFeedback({ tone: 'success', text: `Transaction updated to ${nextStatus}.` });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Transaction update failed.',
      });
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Orders & Transactions</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track buyer enquiries, negotiations, agreements, and completed recoveries. Only
            completed, evidenced transactions count as completed recovery outcomes.
          </p>
        </div>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.text} />}

        {query.isLoading ? (
          <LoadingState message="Loading transactions..." />
        ) : query.isError ? (
          <AlertBanner tone="error" message="Could not load transactions." />
        ) : !query.data?.length ? (
          <EmptyState
            title="No marketplace transactions yet"
            description="Submit an enquiry on a published listing or receive an offer to track transactions here."
          />
        ) : (
          <div className="space-y-4">
            {query.data.map((tx) => (
              <Card key={tx.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Listing #{tx.listingId}
                    </p>
                    <p className="text-xs text-slate-500">
                      Agreed / Offered:{' '}
                      {formatMinorCurrency(tx.agreedAmountMinor, tx.currencyCode)} · {tx.createdAt}
                    </p>
                  </div>
                  <Badge
                    tone={
                      tx.transactionStatus === 'COMPLETED'
                        ? 'emerald'
                        : tx.transactionStatus === 'DISPUTED'
                          ? 'rose'
                          : 'sky'
                    }
                  >
                    {formatEnumLabel(tx.transactionStatus)}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-2">
                  {TRANSACTION_STATUS_TRANSITIONS[tx.transactionStatus].map((next) => (
                    <Button
                      key={next}
                      variant={next === 'DISPUTED' ? 'danger' : 'outline'}
                      size="sm"
                      onClick={() => void handleTransition(tx, next)}
                    >
                      Mark {formatEnumLabel(next)}
                    </Button>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShellLayout>
  );
}
