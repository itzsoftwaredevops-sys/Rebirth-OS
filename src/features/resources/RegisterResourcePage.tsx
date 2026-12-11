import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppShellLayout } from '@/components/layout/AppShellLayout';
import {
  AlertBanner,
  Button,
  Card,
  FieldError,
  FieldLabel,
  Input,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { EEE_CATEGORIES } from '@/config/categories';
import { COUNTRY_CONFIGURATIONS } from '@/config/countries';
import { useAuth } from '@/features/auth/AuthContext';
import { createResource } from '@/services/resourceService';
import {
  resourceRegistrationSchema,
  type ResourceRegistrationInput,
} from '@/validation/schemas';

export function RegisterResourcePage() {
  const navigate = useNavigate();
  const { firebaseUser, profile, activeOrgId } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [evidenceRefText, setEvidenceRefText] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResourceRegistrationInput>({
    resolver: zodResolver(resourceRegistrationSchema),
    defaultValues: {
      categoryId: EEE_CATEGORIES[0].id,
      condition: 'MINOR_FAULT',
      quantity: 1,
      countryCode: profile?.countryCode ?? 'NG',
      recoveryPreference: 'ASSESS_FIRST',
      evidenceReferences: [],
      contactPreferences: {
        allowInAppMessages: true,
        preferredWindow: '',
      },
    },
  });

  const onSubmit = async (data: ResourceRegistrationInput) => {
    if (!firebaseUser) return;
    setErrorMessage(null);

    const evidenceReferences = evidenceRefText.trim()
      ? [
          {
            label: 'Primary Evidence Reference',
            referenceType: 'DOCUMENT_REF' as const,
            uriOrRef: evidenceRefText.trim(),
            capturedAt: new Date().toISOString(),
          },
        ]
      : [];

    try {
      const created = await createResource(firebaseUser.uid, activeOrgId, {
        ...data,
        evidenceReferences,
      });
      navigate(`/app/resources/${created.id}`);
    } catch {
      setErrorMessage('Could not register resource. Verify all required fields and try again.');
    }
  };

  return (
    <AppShellLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Register Electronic Resource</h1>
          <p className="mt-1 text-sm text-slate-600">
            Capture structured EEE metadata, ownership declaration, and consent before assessment
            and Digital Rebirth Passport issuance.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="grid gap-5 sm:grid-cols-2" noValidate>
            {errorMessage && (
              <div className="sm:col-span-2">
                <AlertBanner tone="error" message={errorMessage} />
              </div>
            )}

            <div className="sm:col-span-2">
              <FieldLabel htmlFor="res-title" required>Resource Name</FieldLabel>
              <Input
                id="res-title"
                placeholder="e.g., Dell Latitude 5420 Corporate Laptop"
                {...register('title')}
              />
              <FieldError message={errors.title?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="res-cat" required>EEE Category</FieldLabel>
              <Select id="res-cat" {...register('categoryId')}>
                {EEE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </Select>
              <FieldError message={errors.categoryId?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="res-condition" required>Condition</FieldLabel>
              <Select id="res-condition" {...register('condition')}>
                <option value="WORKING">Working (Functional)</option>
                <option value="MINOR_FAULT">Minor Fault (Repairable)</option>
                <option value="MAJOR_FAULT">Major Fault</option>
                <option value="NON_FUNCTIONAL">Non-Functional</option>
                <option value="PARTS_ONLY">Parts Only</option>
                <option value="HAZARDOUS_DAMAGED">Hazardous / Damaged (Battery, CRT, Leaking)</option>
              </Select>
              <FieldError message={errors.condition?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="res-mfr">Manufacturer (Where Known)</FieldLabel>
              <Input id="res-mfr" placeholder="e.g., Dell, HP, Lenovo, Cisco" {...register('manufacturer')} />
            </div>

            <div>
              <FieldLabel htmlFor="res-model">Model (Where Known)</FieldLabel>
              <Input id="res-model" placeholder="e.g., Latitude 5420" {...register('model')} />
            </div>

            <div>
              <FieldLabel htmlFor="res-qty" required>Quantity</FieldLabel>
              <Input
                id="res-qty"
                type="number"
                min={1}
                {...register('quantity', { valueAsNumber: true })}
              />
              <FieldError message={errors.quantity?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="res-age">Approximate Age (Years)</FieldLabel>
              <Input
                id="res-age"
                type="number"
                min={0}
                max={50}
                {...register('approximateAgeYears', {
                  setValueAs: (v) => (v === '' ? null : Number(v)),
                })}
              />
            </div>

            <div>
              <FieldLabel htmlFor="res-weight">Estimated Weight (Grams)</FieldLabel>
              <Input
                id="res-weight"
                type="number"
                min={1}
                placeholder="e.g., 1500 for 1.5 kg"
                {...register('estimatedWeightGrams', {
                  setValueAs: (v) => (v === '' ? null : Number(v)),
                })}
              />
            </div>

            <div>
              <FieldLabel htmlFor="res-pref" required>Desired Recovery Outcome</FieldLabel>
              <Select id="res-pref" {...register('recoveryPreference')}>
                <option value="ASSESS_FIRST">Assess First (Recommended)</option>
                <option value="REUSE">Reuse</option>
                <option value="REPAIR">Repair</option>
                <option value="REFURBISH">Refurbish</option>
                <option value="RECYCLE">Recycle</option>
                <option value="SELL">Sell on Marketplace</option>
                <option value="DONATE">Donate</option>
              </Select>
            </div>

            <div>
              <FieldLabel htmlFor="res-country" required>Country</FieldLabel>
              <Select id="res-country" {...register('countryCode')}>
                {COUNTRY_CONFIGURATIONS.map((c) => (
                  <option key={c.countryCode} value={c.countryCode}>{c.name}</option>
                ))}
              </Select>
            </div>

            <div>
              <FieldLabel htmlFor="res-region" required>State / Region</FieldLabel>
              <Input id="res-region" placeholder="e.g., Lagos" {...register('region')} />
              <FieldError message={errors.region?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="res-city" required>City / LGA</FieldLabel>
              <Input id="res-city" placeholder="e.g., Ikeja" {...register('city')} />
              <FieldError message={errors.city?.message} />
            </div>

            <div>
              <FieldLabel htmlFor="res-window">Contact Preference Window (Private)</FieldLabel>
              <Input
                id="res-window"
                placeholder="e.g., Weekdays 9:00–16:00 WAT"
                {...register('contactPreferences.preferredWindow')}
              />
            </div>

            <div className="sm:col-span-2">
              <FieldLabel htmlFor="res-evidence">
                Photograph / Evidence Reference (Metadata or External Ref)
              </FieldLabel>
              <Input
                id="res-evidence"
                value={evidenceRefText}
                onChange={(e) => setEvidenceRefText(e.target.value)}
                placeholder="e.g., Asset Tag #IT-2026-044 or external inventory document reference"
              />
            </div>

            <div className="sm:col-span-2">
              <FieldLabel htmlFor="res-desc" required>Description & Fault Notes</FieldLabel>
              <Textarea
                id="res-desc"
                rows={4}
                placeholder="Describe functionality, visible damage, missing parts, or any battery/CRT safety concerns."
                {...register('description')}
              />
              <FieldError message={errors.description?.message} />
            </div>

            <div className="sm:col-span-2 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-start gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 rounded border-slate-300 text-emerald-800"
                  {...register('ownershipDeclared')}
                />
                <span>
                  I declare that I am the lawful owner or authorised representative for this
                  electronic equipment.
                </span>
              </label>
              <FieldError message={errors.ownershipDeclared?.message} />

              <label className="flex items-start gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  className="mt-0.5 rounded border-slate-300 text-emerald-800"
                  {...register('consentAccepted')}
                />
                <span>
                  I consent to recording this resource metadata for circular recovery assessment,
                  and acknowledge my responsibility to wipe personal/corporate data prior to
                  handover.
                </span>
              </label>
              <FieldError message={errors.consentAccepted?.message} />
            </div>

            <div className="sm:col-span-2 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => navigate('/app/resources')}>
                Cancel
              </Button>
              <Button type="submit" loading={isSubmitting}>
                Register Resource
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </AppShellLayout>
  );
}
