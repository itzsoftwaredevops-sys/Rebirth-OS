export interface ResourceCategory {
  id: string;
  label: string;
  description: string;
  requiresHazardousScreening: boolean;
}

export const EEE_CATEGORIES: readonly ResourceCategory[] = [
  {
    id: 'computers-laptops',
    label: 'Computers & Laptops',
    description: 'Desktop PCs, laptops, workstations, and servers',
    requiresHazardousScreening: true,
  },
  {
    id: 'monitors',
    label: 'Monitors & Displays',
    description: 'LCD, LED, OLED, and legacy CRT displays (CRTs require specialist handling)',
    requiresHazardousScreening: true,
  },
  {
    id: 'printers',
    label: 'Printers & Scanners',
    description: 'Laser, inkjet, multifunction office printers, and document scanners',
    requiresHazardousScreening: false,
  },
  {
    id: 'mobile-devices',
    label: 'Mobile Devices',
    description: 'Smartphones, tablets, and handheld terminals with lithium-ion batteries',
    requiresHazardousScreening: true,
  },
  {
    id: 'networking',
    label: 'Networking Equipment',
    description: 'Routers, switches, access points, modems, and telecom hardware',
    requiresHazardousScreening: false,
  },
  {
    id: 'office-electronics',
    label: 'Office Electronics',
    description: 'UPS units, projectors, desk phones, POS terminals, and peripherals',
    requiresHazardousScreening: true,
  },
  {
    id: 'other-eee',
    label: 'Other Eligible EEE',
    description: 'Other non-restricted electrical and electronic equipment',
    requiresHazardousScreening: true,
  },
];

export const CATEGORY_ALIASES: Readonly<Record<string, string>> = {
  'networking-equipment': 'networking',
};

export function normalizeCategoryId(categoryId: string): string {
  const key = categoryId.trim();
  return CATEGORY_ALIASES[key] ?? key;
}

export function getCategoryLabel(categoryId: string): string {
  const normalized = normalizeCategoryId(categoryId);
  return EEE_CATEGORIES.find((c) => c.id === normalized)?.label ?? categoryId;
}
