import { z } from 'zod';
import { detectPublicPiiIndicators } from '@/domain/privacy';
import { ORG_ASSIGNABLE_ROLES } from '@/domain/roles';

export const countryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'Must be a valid 2-letter ISO country code');

export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Must be a valid 3-letter ISO currency code');

export const registerAccountSchema = z.object({
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  countryCode: countryCodeSchema,
  locale: z.string().trim().min(2).max(16),
  acceptedTerms: z.literal(true, {
    error: 'You must accept the Terms of Service and Privacy Policy',
  }),
});

export const completeIncompleteRegistrationSchema = registerAccountSchema.omit({
  password: true,
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const createOrganisationSchema = z.object({
  name: z.string().trim().min(2, 'Organisation name is required').max(120),
  legalName: z.string().trim().min(2, 'Legal name is required').max(160),
  organisationType: z.enum([
    'SME',
    'CORPORATION',
    'UNIVERSITY',
    'GOVERNMENT',
    'NGO',
    'REPAIR_WORKSHOP',
    'REFURBISHER',
    'RECYCLER',
  ]),
  countryCode: countryCodeSchema,
  currencyCode: currencyCodeSchema,
  address: z.string().trim().min(5, 'Address is required').max(250),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  role: z.enum(ORG_ASSIGNABLE_ROLES),
});

export const evidenceReferenceSchema = z.object({
  label: z.string().trim().min(1).max(100),
  referenceType: z.enum(['PHOTO_METADATA', 'DOCUMENT_REF', 'EXTERNAL_LINK']),
  uriOrRef: z.string().trim().min(1).max(500),
  capturedAt: z.iso.datetime(),
});

export const resourceRegistrationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Resource name must be at least 3 characters')
    .max(140)
    .refine(
      (val) => !detectPublicPiiIndicators(val).some((f) => ['EMAIL_ADDRESS', 'PHONE_NUMBER', 'GPS_COORDINATES', 'CONTACT_PROMPT'].includes(f)),
      'Resource name must not include personal email addresses, phone numbers, or GPS coordinates',
    ),
  description: z.string().trim().min(10, 'Provide at least 10 characters of description').max(2000),
  categoryId: z.string().trim().min(1, 'Category is required'),
  manufacturer: z
    .string()
    .trim()
    .max(80)
    .refine(
      (val) => !val || detectPublicPiiIndicators(val).length === 0,
      'Manufacturer must not contain emails, phones, handles, URLs, or street addresses',
    )
    .nullable()
    .optional(),
  model: z
    .string()
    .trim()
    .max(80)
    .refine(
      (val) => !val || detectPublicPiiIndicators(val).length === 0,
      'Model must not contain emails, phones, handles, URLs, or street addresses',
    )
    .nullable()
    .optional(),
  condition: z.enum([
    'WORKING',
    'MINOR_FAULT',
    'MAJOR_FAULT',
    'NON_FUNCTIONAL',
    'PARTS_ONLY',
    'HAZARDOUS_DAMAGED',
  ]),
  approximateAgeYears: z.number().min(0).max(50).nullable().optional(),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(10000),
  estimatedWeightGrams: z.number().int().positive().max(100_000_000).nullable().optional(),
  countryCode: countryCodeSchema,
  region: z.string().trim().min(2, 'Region/State is required').max(80),
  city: z.string().trim().min(2, 'City is required').max(80),
  recoveryPreference: z.enum([
    'REUSE',
    'REPAIR',
    'REFURBISH',
    'RECYCLE',
    'SELL',
    'DONATE',
    'ASSESS_FIRST',
  ]),
  ownershipDeclared: z.literal(true, {
    error: 'Ownership or authorised control declaration is required',
  }),
  evidenceReferences: z.array(evidenceReferenceSchema).max(10),
  contactPreferences: z.object({
    allowInAppMessages: z.boolean(),
    preferredWindow: z.string().trim().max(80).optional(),
  }),
  consentAccepted: z.literal(true, {
    error: 'Submission consent is required',
  }),
});

export const custodyEventInputSchema = z.object({
  eventType: z.enum([
    'REGISTERED',
    'ASSESSED',
    'LISTED',
    'MATCHED',
    'COLLECTED',
    'IN_PROCESSING',
    'RECOVERED',
    'DISPUTED',
    'VERIFICATION_UPDATED',
    'CUSTODY_TRANSFERRED',
  ]),
  newCustodianId: z.string().trim().min(1, 'New custodian is required'),
  location: z
    .string()
    .trim()
    .min(2, 'Location (City, State/Region, Country) is required')
    .max(140)
    .refine(
      (val) => detectPublicPiiIndicators(val).length === 0,
      'Use coarse City, State/Region, Country granularity only (no emails, phones, coordinates, or street addresses)',
    ),
  evidenceReference: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().min(3, 'Provide brief event notes').max(1000),
});

export const marketplaceListingSchema = z.object({
  listingType: z.enum(['PRODUCT', 'RESOURCE', 'RECOVERY_SERVICE']),
  categoryId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(2000),
  condition: z.enum([
    'WORKING',
    'MINOR_FAULT',
    'MAJOR_FAULT',
    'NON_FUNCTIONAL',
    'PARTS_ONLY',
  ]),
  askingPriceMinor: z.number().int().min(0),
  currencyCode: currencyCodeSchema,
  countryCode: countryCodeSchema,
  region: z.string().trim().min(2).max(80),
});

export type RegisterAccountInput = z.infer<typeof registerAccountSchema>;
export type CompleteIncompleteRegistrationInput = z.infer<typeof completeIncompleteRegistrationSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateOrganisationInput = z.infer<typeof createOrganisationSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type ResourceRegistrationInput = z.infer<typeof resourceRegistrationSchema>;
export type CustodyEventFormInput = z.infer<typeof custodyEventInputSchema>;
export type MarketplaceListingInput = z.infer<typeof marketplaceListingSchema>;
