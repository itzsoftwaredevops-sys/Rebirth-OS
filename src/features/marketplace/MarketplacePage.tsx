import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  LoadingState,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { EEE_CATEGORIES, getCategoryLabel } from '@/config/categories';
import { formatEnumLabel } from '@/domain/displayLabels';
import { COUNTRY_CONFIGURATIONS } from '@/config/countries';
import { formatMinorCurrency, majorToMinorUnits } from '@/domain/currency';
import type { ListingType, MarketplaceListing } from '@/domain/types';
import { useAuth } from '@/features/auth/AuthContext';
import {
  createMarketplaceListing,
  createTransactionEnquiry,
  listPublishedListings,
} from '@/services/marketplaceService';
import type { MarketplaceListingInput } from '@/validation/schemas';

export function MarketplacePage() {
  const { firebaseUser, activeOrgId, profile } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [listingType, setListingType] = useState<ListingType>('RESOURCE');
  const [categoryId, setCategoryId] = useState(EEE_CATEGORIES[0].id);
  const [condition, setCondition] = useState<MarketplaceListingInput['condition']>('MINOR_FAULT');
  const [priceMajor, setPriceMajor] = useState('0');
  const [currencyCode, setCurrencyCode] = useState('NGN');
  const [countryCode, setCountryCode] = useState(profile?.countryCode ?? 'NG');
  const [region, setRegion] = useState('Lagos');
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const listingsQuery = useQuery({
    queryKey: ['published-listings'],
    queryFn: () => listPublishedListings(),
  });

  const filtered = (listingsQuery.data ?? []).filter((l) => {
    const matchesSearch = `${l.title} ${l.description} ${l.region}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchesCat = !categoryFilter || l.categoryId === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setCreating(true);
    setFeedback(null);
    try {
      const askingPriceMinor = majorToMinorUnits(Number(priceMajor || 0), currencyCode);
      await createMarketplaceListing({
        sellerUid: firebaseUser.uid,
        organisationId: activeOrgId,
        publishImmediately: true,
        input: {
          listingType,
          categoryId,
          title,
          description,
          condition,
          askingPriceMinor,
          currencyCode,
          countryCode,
          region,
        },
      });
      setTitle('');
      setDescription('');
      setPriceMajor('0');
      await queryClient.invalidateQueries({ queryKey: ['published-listings'] });
      setFeedback({ tone: 'success', text: 'Listing published to the Circular Marketplace.' });
    } catch {
      setFeedback({ tone: 'error', text: 'Could not publish listing. Check inputs and try again.' });
    } finally {
      setCreating(false);
    }
  };

  const handleEnquire = async (listing: MarketplaceListing) => {
    if (!firebaseUser) return;
    setFeedback(null);
    try {
      await createTransactionEnquiry({
        listing,
        buyerUid: firebaseUser.uid,
        offerAmountMinor: listing.askingPriceMinor,
        notes: 'Initial buyer enquiry submitted via Circular Marketplace.',
      });
      setFeedback({
        tone: 'success',
        text: `Enquiry opened for "${listing.title}". Track progress in Orders & Transactions.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not submit buyer enquiry.',
      });
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Circular Marketplace</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilot Mode Notice: 0% platform commission while pricing is validated. Online card
            payments are not collected; enquiries and agreed terms are tracked transparently.
          </p>
        </div>

        {feedback && <AlertBanner tone={feedback.tone} message={feedback.text} />}

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Publish a Listing</h2>
          <form onSubmit={handleCreateListing} className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="lst-title" required>Listing Title</FieldLabel>
              <Input id="lst-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <FieldLabel htmlFor="lst-type">Listing Type</FieldLabel>
              <Select id="lst-type" value={listingType} onChange={(e) => setListingType(e.target.value as ListingType)}>
                <option value="RESOURCE">Resource Listing</option>
                <option value="PRODUCT">Refurbished Product</option>
                <option value="RECOVERY_SERVICE">Recovery Service</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="lst-cat">Category</FieldLabel>
              <Select id="lst-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {EEE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="lst-cond">Condition</FieldLabel>
              <Select
                id="lst-cond"
                value={condition}
                onChange={(e) => setCondition(e.target.value as MarketplaceListingInput['condition'])}
              >
                <option value="WORKING">Working</option>
                <option value="MINOR_FAULT">Minor Fault</option>
                <option value="MAJOR_FAULT">Major Fault</option>
                <option value="NON_FUNCTIONAL">Non-Functional</option>
                <option value="PARTS_ONLY">Parts Only</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="lst-price">Asking Price (Major Units)</FieldLabel>
              <Input id="lst-price" type="number" min="0" step="0.01" value={priceMajor} onChange={(e) => setPriceMajor(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="lst-cur">ISO Currency</FieldLabel>
              <Input id="lst-cur" maxLength={3} value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())} />
            </div>
            <div>
              <FieldLabel htmlFor="lst-country">Country</FieldLabel>
              <Select id="lst-country" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
                {COUNTRY_CONFIGURATIONS.map((c) => <option key={c.countryCode} value={c.countryCode}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="lst-region">Region / State</FieldLabel>
              <Input id="lst-region" value={region} onChange={(e) => setRegion(e.target.value)} required />
            </div>
            <div className="sm:col-span-3">
              <FieldLabel htmlFor="lst-desc" required>Description</FieldLabel>
              <Textarea id="lst-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} required />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" loading={creating}>Publish Listing</Button>
            </div>
          </form>
        </Card>

        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            className="sm:col-span-2"
            placeholder="Search listings by title, notes, or region..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All Categories</option>
            {EEE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </Select>
        </div>

        {listingsQuery.isLoading ? (
          <LoadingState message="Loading marketplace listings..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No matching listings" description="Publish a listing above or adjust your search filters." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="sky">{formatEnumLabel(item.listingType)}</Badge>
                    <span className="text-sm font-semibold text-emerald-800">
                      {formatMinorCurrency(item.askingPriceMinor, item.currencyCode)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {getCategoryLabel(item.categoryId)} · {formatEnumLabel(item.condition)} · {item.region},{' '}
                    {item.countryCode}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">{item.description}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={item.sellerUid === firebaseUser?.uid}
                  onClick={() => void handleEnquire(item)}
                >
                  {item.sellerUid === firebaseUser?.uid ? 'Your Listing' : 'Submit Enquiry / Offer'}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShellLayout>
  );
}
