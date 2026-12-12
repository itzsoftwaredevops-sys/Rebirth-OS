import type {
  AssessmentRecommendation,
  RecoveryPartnerProfile,
  RecoveryPreference,
  ResourceCondition,
} from './types';

export interface PartnerMatchTarget {
  categoryId: string;
  condition: ResourceCondition;
  countryCode: string;
  region: string;
  recoveryPreference: RecoveryPreference;
  recommendation?: AssessmentRecommendation;
}

export interface PartnerMatchResult {
  partner: RecoveryPartnerProfile;
  eligible: boolean;
  score: number;
  reasons: string[];
  disqualificationReason?: string;
}

export function isPartnerVerificationValid(
  partner: RecoveryPartnerProfile,
  now: Date = new Date(),
): boolean {
  if (partner.verificationStatus !== 'VERIFIED') return false;
  if (!partner.verificationExpiresAt) return true;
  return new Date(partner.verificationExpiresAt).getTime() > now.getTime();
}

export function scoreRecoveryPartner(
  target: PartnerMatchTarget,
  partner: RecoveryPartnerProfile,
  now: Date = new Date(),
): PartnerMatchResult {
  const reasons: string[] = [];
  const requiresHazardousHandling =
    target.condition === 'HAZARDOUS_DAMAGED' ||
    target.recommendation === 'SPECIALIST_REVIEW_REQUIRED';

  // Hard Gate 1: Verification must be active
  if (!isPartnerVerificationValid(partner, now)) {
    return {
      partner,
      eligible: false,
      score: 0,
      reasons: [],
      disqualificationReason: 'Partner verification is pending, rejected, or expired.',
    };
  }

  // Hard Gate 2: Hazardous materials MUST ONLY go to verified hazardous-authorised partners
  if (requiresHazardousHandling && !partner.handlesHazardous) {
    return {
      partner,
      eligible: false,
      score: 0,
      reasons: [],
      disqualificationReason:
        'Excluded by safety policy: partner is not authorised to handle hazardous or specialist WEEE.',
    };
  }

  let score = 20; // Verified baseline
  reasons.push('Platform-verified recovery partner with active status.');

  if (requiresHazardousHandling && partner.handlesHazardous) {
    score += 20;
    reasons.push('Authorised for hazardous / specialist EEE handling.');
  }

  // Category compatibility (up to +25)
  if (partner.capabilities.includes(target.categoryId) || partner.capabilities.includes('all-eee')) {
    score += 25;
    reasons.push(`Supports ${target.categoryId} category.`);
  }

  // Geographic proximity (up to +20)
  const sameCountry = partner.countryCode.toUpperCase() === target.countryCode.toUpperCase();
  const sameRegion = partner.serviceRegions.some(
    (r) => r.trim().toLowerCase() === target.region.trim().toLowerCase(),
  );
  if (sameCountry && sameRegion) {
    score += 20;
    reasons.push(`Operates directly in ${target.region}, ${target.countryCode}.`);
  } else if (sameCountry) {
    score += 10;
    reasons.push(`Operates in ${target.countryCode} (regional logistics may apply).`);
  }

  // Recovery outcome alignment (up to +15)
  const desired = target.recommendation ?? target.recoveryPreference;
  if (
    (desired === 'REPAIR_CANDIDATE' || desired === 'REPAIR') &&
    partner.partnerType === 'REPAIR_TECHNICIAN'
  ) {
    score += 15;
    reasons.push('Partner specialisation matches Repair outcome.');
  } else if (
    (desired === 'REFURBISHMENT_CANDIDATE' || desired === 'REFURBISH') &&
    partner.partnerType === 'REFURBISHER'
  ) {
    score += 15;
    reasons.push('Partner specialisation matches Refurbishment outcome.');
  } else if (
    (desired === 'RECYCLING_CANDIDATE' ||
      desired === 'RECYCLE' ||
      desired === 'SPECIALIST_REVIEW_REQUIRED') &&
    partner.partnerType === 'RECOVERY_PARTNER'
  ) {
    score += 15;
    reasons.push('Partner specialisation matches Licensed Recycling / Material Recovery.');
  }

  return {
    partner,
    eligible: true,
    score: Math.min(100, score),
    reasons,
  };
}

export function rankRecoveryPartners(
  target: PartnerMatchTarget,
  partners: readonly RecoveryPartnerProfile[],
  now: Date = new Date(),
): PartnerMatchResult[] {
  return partners
    .map((p) => scoreRecoveryPartner(target, p, now))
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score);
}
