import type { AssessmentRecommendation, ResourceCondition } from './types';

export const ASSESSMENT_RULES_VERSION = '1.0.0';

export interface HazardousIndicators {
  swollenOrLeakingBattery: boolean;
  crackedCrtDisplay: boolean;
  burntPcbOrChemicalOdor: boolean;
  mercuryContainingLamp: boolean;
}

export interface AssessmentInput {
  categoryId: string;
  condition: ResourceCondition;
  approximateAgeYears: number | null;
  damageDescription: string;
  powersOn: boolean | null;
  isComplete: boolean | null;
  availableParts: string;
  repairHistory: string;
  evidenceCount: number;
  hazardousIndicators: HazardousIndicators;
}

export interface DeterministicAssessmentResult {
  rulesVersion: string;
  recommendation: AssessmentRecommendation;
  confidenceScore: number;
  evidenceCompleteness: number;
  reasoning: string[];
  missingInformation: string[];
  safetyWarnings: string[];
  humanReviewRequired: boolean;
}

export function evaluateResourceAssessment(input: AssessmentInput): DeterministicAssessmentResult {
  const reasoning: string[] = [];
  const missingInformation: string[] = [];
  const safetyWarnings: string[] = [];

  // 1. Evidence completeness scoring (transparent 0–100)
  let completenessPoints = 20; // category + condition always present
  if (input.approximateAgeYears !== null) completenessPoints += 15;
  else missingInformation.push('Approximate device age (years) not provided.');

  if (input.powersOn !== null) completenessPoints += 20;
  else missingInformation.push('Power-on test status not provided.');

  if (input.isComplete !== null) completenessPoints += 15;
  else missingInformation.push('Hardware completeness (missing parts/cables) not specified.');

  if (input.damageDescription.trim().length >= 20) completenessPoints += 15;
  else missingInformation.push('Detailed fault or physical damage description is brief or missing.');

  if (input.evidenceCount > 0) completenessPoints += 15;
  else missingInformation.push('No photo metadata or supporting evidence reference attached.');

  const evidenceCompleteness = Math.min(100, completenessPoints);

  // Always remind about data sanitization for data-bearing EEE categories
  if (['computers-laptops', 'mobile-devices', 'networking', 'printers'].includes(input.categoryId)) {
    safetyWarnings.push(
      'Data Sanitization Reminder: Wipe personal or corporate storage media before handover or use a verified partner offering certified data destruction.',
    );
  }

  // 2. Mandatory Hazardous Gate — NEVER auto-approved
  const haz = input.hazardousIndicators;
  const hasHazardousFlag =
    input.condition === 'HAZARDOUS_DAMAGED' ||
    haz.swollenOrLeakingBattery ||
    haz.crackedCrtDisplay ||
    haz.burntPcbOrChemicalOdor ||
    haz.mercuryContainingLamp;

  if (hasHazardousFlag) {
    if (haz.swollenOrLeakingBattery) {
      safetyWarnings.push(
        'Thermal Runaway Hazard: Swollen or leaking lithium-ion batteries must not be punctured, crushed, or shipped via standard couriers.',
      );
    }
    if (haz.crackedCrtDisplay) {
      safetyWarnings.push(
        'Toxic Heavy-Metal Hazard: Damaged CRT displays contain leaded glass and phosphor coatings requiring licensed hazardous containment.',
      );
    }
    if (haz.burntPcbOrChemicalOdor) {
      safetyWarnings.push(
        'Chemical Hazard: Burnt circuit boards or leaking capacitors require specialist PPE and licensed WEEE processing.',
      );
    }
    if (haz.mercuryContainingLamp) {
      safetyWarnings.push(
        'Mercury Hazard: Backlit lamps or mercury-bearing components must be routed exclusively to licensed hazardous recyclers.',
      );
    }
    if (input.condition === 'HAZARDOUS_DAMAGED') {
      reasoning.push('Asset condition is marked HAZARDOUS_DAMAGED.');
    }
    reasoning.push(
      'Hazardous indicators detected; automated approval is prohibited and specialist human review is mandatory.',
    );

    return {
      rulesVersion: ASSESSMENT_RULES_VERSION,
      recommendation: 'SPECIALIST_REVIEW_REQUIRED',
      confidenceScore: Math.max(75, evidenceCompleteness),
      evidenceCompleteness,
      reasoning,
      missingInformation,
      safetyWarnings,
      humanReviewRequired: true,
    };
  }

  // 3. Deterministic Circular Triage Rules
  const age = input.approximateAgeYears;
  let recommendation: AssessmentRecommendation;
  let baseConfidence = 70;
  let humanReviewRequired = false;

  if (input.condition === 'WORKING' && input.powersOn !== false && input.isComplete !== false) {
    if (age !== null && age > 8) {
      recommendation = 'REFURBISHMENT_CANDIDATE';
      reasoning.push('Equipment is functional but exceeds 8 years of age; inspection and refurbishment recommended before redistribution.');
      baseConfidence = 80;
    } else {
      recommendation = 'REUSE_CANDIDATE';
      reasoning.push('Equipment is working, complete, and within active useful service life for direct reuse.');
      baseConfidence = 88;
    }
  } else if (input.condition === 'MINOR_FAULT') {
    recommendation = 'REPAIR_CANDIDATE';
    reasoning.push('Equipment exhibits minor faults with strong economic and environmental viability for component-level repair.');
    baseConfidence = 84;
  } else if (input.condition === 'MAJOR_FAULT') {
    if (age !== null && age >= 7) {
      recommendation = 'RECYCLING_CANDIDATE';
      reasoning.push('Major faults combined with high asset age (>= 7 years) typically favor parts harvesting and licensed material recycling.');
      baseConfidence = 76;
    } else {
      recommendation = 'REFURBISHMENT_CANDIDATE';
      reasoning.push('Major faults on relatively recent equipment warrant professional refurbishment evaluation.');
      baseConfidence = 72;
      humanReviewRequired = true;
    }
  } else if (input.condition === 'PARTS_ONLY') {
    recommendation = 'REFURBISHMENT_CANDIDATE';
    reasoning.push('Unit is suitable for component harvesting by vetted refurbishers before residual recycling.');
    baseConfidence = 78;
  } else {
    // NON_FUNCTIONAL
    if (input.powersOn === false && (age === null || age >= 5)) {
      recommendation = 'RECYCLING_CANDIDATE';
      reasoning.push('Non-functional equipment failing power-on diagnostics is routed for licensed material recovery.');
      baseConfidence = 82;
    } else {
      recommendation = 'REPAIR_CANDIDATE';
      reasoning.push('Non-functional asset requires technician bench diagnosis to determine repairability vs. recycling.');
      baseConfidence = 65;
      humanReviewRequired = true;
    }
  }

  if (input.repairHistory.trim().length > 0) {
    reasoning.push('Prior repair history provided for technician context.');
  }

  if (evidenceCompleteness < 50) {
    humanReviewRequired = true;
    reasoning.push('Evidence completeness is below 50%; human review recommended prior to partner dispatch.');
  }

  const confidenceScore = Math.round(baseConfidence * 0.65 + evidenceCompleteness * 0.35);

  return {
    rulesVersion: ASSESSMENT_RULES_VERSION,
    recommendation,
    confidenceScore: Math.min(98, Math.max(30, confidenceScore)),
    evidenceCompleteness,
    reasoning,
    missingInformation,
    safetyWarnings,
    humanReviewRequired,
  };
}
