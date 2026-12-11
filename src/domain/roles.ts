export const USER_ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'ORGANIZATION_ADMIN',
  'BUSINESS_OWNER',
  'RECOVERY_PARTNER',
  'REPAIR_TECHNICIAN',
  'REFURBISHER',
  'INDIVIDUAL_USER',
  'BUYER',
  'AUDITOR',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const PLATFORM_ROLES = ['USER', 'PLATFORM_ADMIN', 'SUPER_ADMIN'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const ORG_ASSIGNABLE_ROLES = [
  'ORGANIZATION_ADMIN',
  'BUSINESS_OWNER',
  'RECOVERY_PARTNER',
  'REPAIR_TECHNICIAN',
  'REFURBISHER',
  'BUYER',
  'AUDITOR',
] as const;

export type OrgAssignableRole = (typeof ORG_ASSIGNABLE_ROLES)[number];

export function isPlatformAdminRole(role: PlatformRole | UserRole | undefined): boolean {
  return role === 'SUPER_ADMIN' || role === 'PLATFORM_ADMIN';
}

export function isOrgAdminRole(role: UserRole | undefined): boolean {
  return role === 'ORGANIZATION_ADMIN' || role === 'BUSINESS_OWNER';
}

export function canAttestCustodyRole(role: UserRole | undefined): boolean {
  return (
    role === 'RECOVERY_PARTNER' ||
    role === 'REPAIR_TECHNICIAN' ||
    role === 'REFURBISHER' ||
    role === 'PLATFORM_ADMIN' ||
    role === 'SUPER_ADMIN'
  );
}
