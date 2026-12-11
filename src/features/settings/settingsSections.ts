import {
  IconAlertTriangle,
  IconBell,
  IconBuildingBank,
  IconBuildingStore,
  IconCashRegister,
  IconAdjustments,
  IconCategory,
  IconCloud,
  IconCloudUpload,
  IconDatabase,
  IconDeviceDesktopAnalytics,
  IconFileText,
  IconFlag,
  IconFrame,
  IconLayoutBoard,
  IconListDetails,
  IconPalette,
  IconTags,
  IconPhoto,
  IconPrinter,
  IconInfoCircle,
  IconBuildingCommunity,
  IconTool,
} from '@tabler/icons-react';
import { PERMISSIONS, type Permission } from '@/constants/permissions';

export type SettingsSectionId =
  | 'shop-profile'
  | 'daily-goal'
  | 'billing-screen'
  | 'notifications'
  | 'register-shifts'
  | 'cash-rules'
  | 'cash-categories'
  | 'payees'
  | 'repair-services'
  | 'print-services'
  | 'frame-sizes'
  | 'branding'
  | 'bank-details'
  | 'printing'
  | 'document-designs'
  | 'labels'
  | 'templates'
  | 'about'
  | 'updates'
  | 'account'
  | 'sync'
  | 'conflicts'
  | 'backup'
  | 'benchmark'
  | 'logs';

export interface SettingsSectionMeta {
  id: SettingsSectionId;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof IconBuildingStore;
  desktopOnly?: boolean;
  /** Hidden unless the desktop shell reports a configured cloud. */
  requiresCloud?: boolean;
  /** Hidden until this device is linked to a cloud account (implies requiresCloud). */
  requiresLink?: boolean;
  comingSoon?: boolean;
  disabled?: boolean;
  /**
   * Besides an Admin (who sees every section), anyone holding this permission may open it. A
   * section without one is for Admins only.
   */
  permission?: Permission;
}

export const SETTINGS_SECTIONS: SettingsSectionMeta[] = [
  {
    id: 'shop-profile',
    label: 'Shop Profile',
    shortLabel: 'Profile',
    description: 'Business name, address and contact details',
    icon: IconBuildingStore,
  },
  {
    id: 'daily-goal',
    label: 'Daily Sales Goal',
    shortLabel: 'Daily goal',
    description: 'The amount to aim for each day, shown on the dashboard',
    icon: IconFlag,
  },
  {
    id: 'billing-screen',
    label: 'Billing Screen',
    shortLabel: 'Billing',
    description: 'Classic or Counter layout for your billing screen',
    icon: IconLayoutBoard,
    permission: PERMISSIONS.BILLING_WRITE,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    shortLabel: 'Alerts',
    description: 'Everything that happened in your shop, with filters',
    icon: IconBell,
    permission: PERMISSIONS.NOTIFICATIONS_VIEW,
  },
  {
    id: 'register-shifts',
    label: 'Registers & Shifts',
    shortLabel: 'Registers',
    description: 'Personal or shop-wide shifts, cash drawer scope, and multi-device access',
    icon: IconCashRegister,
  },
  {
    id: 'cash-rules',
    label: 'Cash Drawer Rules',
    shortLabel: 'Drawer rules',
    description: 'Undo time, approval limit, quick amounts and float target',
    icon: IconAdjustments,
  },
  {
    id: 'cash-categories',
    label: 'Cash Categories',
    shortLabel: 'Categories',
    description: 'Rename, hide, merge and review what cash is filed under',
    icon: IconCategory,
  },
  {
    id: 'payees',
    label: 'Landlords & Companies',
    shortLabel: 'Payees',
    description: 'Who you pay rent and bills to: add, rename and hide',
    icon: IconBuildingCommunity,
    permission: PERMISSIONS.PAYEES_MANAGE,
  },
  {
    id: 'repair-services',
    label: 'Repair Services',
    shortLabel: 'Repairs',
    description: 'The repairs you do often, with their usual labour and warranty',
    icon: IconTool,
    permission: PERMISSIONS.REPAIR_SERVICES_MANAGE,
  },
  {
    id: 'print-services',
    label: 'Print Services',
    shortLabel: 'Printing work',
    description: 'The print work you do often, with its price for one and warranty',
    icon: IconPrinter,
    permission: PERMISSIONS.PRINT_SERVICES_MANAGE,
  },
  {
    id: 'frame-sizes',
    label: 'Frame Sizes',
    shortLabel: 'Frames',
    description: 'Frame sizes offered on photo and framing jobs',
    icon: IconFrame,
    permission: PERMISSIONS.PRINT_FRAME_SIZES_MANAGE,
  },
  {
    id: 'branding',
    label: 'Branding & Logo',
    shortLabel: 'Branding',
    description: 'The logo shown on your printed documents',
    icon: IconPhoto,
    comingSoon: true,
    disabled: true,
  },
  {
    id: 'bank-details',
    label: 'Bank Details',
    shortLabel: 'Bank',
    description: 'Account details shown on invoices',
    icon: IconBuildingBank,
    comingSoon: true,
    disabled: true,
  },
  {
    id: 'printing',
    label: 'Printing & Documents',
    shortLabel: 'Printing',
    description: 'Receipt paper size and what prints by default',
    icon: IconPrinter,
  },
  {
    id: 'document-designs',
    label: 'Document Designs',
    shortLabel: 'Designs',
    description: 'Choose how invoices, receipts and credit notes look',
    icon: IconPalette,
  },
  {
    id: 'labels',
    label: 'Label Printing',
    shortLabel: 'Labels',
    description: 'Barcode and QR stickers: how they look and how they print',
    icon: IconTags,
  },
  {
    id: 'templates',
    label: 'Document Templates',
    shortLabel: 'Templates',
    description: 'Warranty policy and footer text',
    icon: IconFileText,
  },
  {
    id: 'about',
    label: 'About',
    shortLabel: 'About',
    description: 'Version, build details and system information',
    icon: IconInfoCircle,
  },
  {
    id: 'account',
    label: 'Cloud Account',
    shortLabel: 'Account',
    description: 'Optional free account for cloud backup and web access',
    icon: IconCloud,
    desktopOnly: true,
    requiresCloud: true,
  },
  {
    id: 'sync',
    label: 'Cloud Sync',
    shortLabel: 'Sync',
    description: 'Keep this computer and your other devices up to date',
    icon: IconCloudUpload,
    desktopOnly: true,
    requiresCloud: true,
    requiresLink: true,
  },
  {
    id: 'conflicts',
    label: 'Sync Conflicts',
    shortLabel: 'Conflicts',
    description: 'Changes from other devices that are worth a second look',
    icon: IconAlertTriangle,
    desktopOnly: true,
    requiresCloud: true,
    requiresLink: true,
  },
  {
    id: 'backup',
    label: 'Data Backup & Restore',
    shortLabel: 'Data',
    description: 'Export all shop records or restore from a backup file',
    icon: IconDatabase,
    desktopOnly: true,
  },
  {
    id: 'benchmark',
    label: 'System Benchmark',
    shortLabel: 'Benchmark',
    description: 'Test computer performance, POS speed & document rendering',
    icon: IconDeviceDesktopAnalytics,
    desktopOnly: true,
  },
  {
    id: 'logs',
    label: 'Activity Log',
    shortLabel: 'Log',
    description: 'Everything recorded on this computer, with date and time',
    icon: IconListDetails,
    desktopOnly: true,
  },
];

export const getVisibleSettingsSections = (
  isDesktop: boolean,
  cloudEnabled = false,
  cloudLinked = false
): SettingsSectionMeta[] =>
  SETTINGS_SECTIONS.filter(
    (section) =>
      (!section.desktopOnly || isDesktop) &&
      (!section.requiresCloud || cloudEnabled) &&
      (!section.requiresLink || cloudLinked)
  );

/** Every permission that opens at least one section; holding one lets a non-Admin into Settings. */
export const SETTINGS_PERMISSIONS: Permission[] = SETTINGS_SECTIONS.flatMap((s) =>
  s.permission === undefined ? [] : [s.permission]
);

export interface SettingsAccess {
  isAdmin: boolean;
  permissions: string[];
}

/** Keeps the sections this person may open: all of them for an Admin, else those their permissions grant. */
export const sectionsForAccess = (
  sections: SettingsSectionMeta[],
  access: SettingsAccess
): SettingsSectionMeta[] =>
  sections.filter(
    (section) =>
      access.isAdmin ||
      (section.permission !== undefined && access.permissions.includes(section.permission))
  );

export const canOpenSettings = (access: SettingsAccess): boolean =>
  access.isAdmin || SETTINGS_PERMISSIONS.some((p) => access.permissions.includes(p));
