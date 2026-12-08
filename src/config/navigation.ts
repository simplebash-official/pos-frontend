import { ComponentType } from 'react';
import {
  IconBox,
  IconBuildingBank,
  IconCashBanknote,
  IconCashRegister,
  IconChartBar,
  IconChartHistogram,
  IconChartPie,
  IconClockDollar,
  IconCoins,
  IconFileDollar,
  IconHammer,
  IconKey,
  IconLayoutDashboard,
  IconMessage2Dollar,
  IconPackage,
  IconReportMoney,
  IconShieldCheck,
  IconShoppingCart,
  IconTags,
  IconTruckDelivery,
  IconUserCheck,
  IconUsers,
  IconWallet,
} from '@tabler/icons-react';
import { ROUTES, PERMISSIONS } from '@/constants';
import type { Permission } from '@/constants/permissions';

export interface NavItemConfig {
  label: string;
  icon: ComponentType<{ size?: number | string; stroke?: number | string }>;
  to: string;
  color: string;
  /** Reserved for routes backed by the backend's `AdminUser` extractor (e.g. Suppliers). */
  adminOnly?: boolean;
  /** OR semantics — any one of these grants visibility. For routes backed by a permission check. */
  requiredPermissions?: Permission[];
}

export interface NavCategoryGroup {
  id: string;
  title: string;
  icon: NavItemConfig['icon'];
  color: string;
  items: NavItemConfig[];
}

/** The daily screens: always on view above the sections, with no header to fold them under. */
export const NAV_PINNED: NavItemConfig[] = [
  {
    label: 'Dashboard',
    icon: IconLayoutDashboard,
    to: ROUTES.DASHBOARD,
    color: 'blue',
  },
  {
    label: 'Billing',
    icon: IconCashRegister,
    to: ROUTES.BILLING,
    color: 'cyan',
  },
  {
    label: 'Jobs',
    icon: IconHammer,
    to: ROUTES.JOBS,
    color: 'orange',
  },
];

/** Ordered from most to least used. */
export const NAV_CATEGORIES: NavCategoryGroup[] = [
  {
    id: 'sales',
    title: 'Sales',
    icon: IconShoppingCart,
    color: 'cyan',
    items: [
      {
        label: 'Invoices',
        icon: IconFileDollar,
        to: ROUTES.INVOICES,
        color: 'grape',
      },
      {
        label: 'Customers',
        icon: IconUsers,
        to: ROUTES.CUSTOMERS,
        color: 'violet',
      },
      {
        label: 'Warranties',
        icon: IconShieldCheck,
        to: ROUTES.WARRANTIES,
        color: 'blue',
        requiredPermissions: [PERMISSIONS.WARRANTIES_VIEW],
      },
      {
        label: 'Quotations',
        icon: IconMessage2Dollar,
        to: ROUTES.QUOTATIONS,
        color: 'lime',
        requiredPermissions: [PERMISSIONS.QUOTATIONS_MANAGE],
      },
    ],
  },
  {
    id: 'stock',
    title: 'Stock',
    icon: IconBox,
    color: 'lime',
    items: [
      {
        label: 'Items & Stock',
        icon: IconPackage,
        to: ROUTES.INVENTORY,
        color: 'indigo',
      },
      {
        label: 'Suppliers',
        icon: IconTruckDelivery,
        to: ROUTES.SUPPLIERS,
        color: 'amber',
        adminOnly: true,
      },
      {
        label: 'Labels',
        icon: IconTags,
        to: ROUTES.LABELS,
        color: 'blue',
        requiredPermissions: [PERMISSIONS.INVENTORY_WRITE],
      },
    ],
  },
  {
    id: 'money',
    title: 'Money',
    icon: IconCoins,
    color: 'green',
    items: [
      {
        label: 'Cash Shifts',
        icon: IconClockDollar,
        to: ROUTES.SHIFTS,
        color: 'teal',
        requiredPermissions: [PERMISSIONS.REGISTER_SESSIONS_VIEW],
      },
      {
        label: 'Expenses',
        icon: IconWallet,
        to: ROUTES.EXPENSES,
        color: 'red',
        requiredPermissions: [PERMISSIONS.EXPENSES_VIEW],
      },
      {
        label: 'Income',
        icon: IconCashBanknote,
        to: ROUTES.INCOME,
        color: 'green',
        requiredPermissions: [PERMISSIONS.INCOME_VIEW],
      },
      {
        label: 'Dues & Advances',
        icon: IconReportMoney,
        to: ROUTES.BALANCES,
        color: 'orange',
        requiredPermissions: [PERMISSIONS.BALANCES_VIEW],
      },
      {
        label: 'Cash & Bank',
        icon: IconBuildingBank,
        to: ROUTES.MONEY_ACCOUNTS,
        color: 'indigo',
        requiredPermissions: [PERMISSIONS.ACCOUNTS_VIEW],
      },
    ],
  },
  {
    id: 'business',
    title: 'Business',
    icon: IconChartPie,
    color: 'orange',
    items: [
      {
        label: 'Reports',
        icon: IconChartBar,
        to: ROUTES.REPORTS,
        color: 'green',
        requiredPermissions: [PERMISSIONS.REPORTS_VIEW],
      },
      {
        label: 'Money Reports',
        icon: IconChartHistogram,
        to: ROUTES.MONEY_REPORTS,
        color: 'teal',
        requiredPermissions: [PERMISSIONS.REPORTS_VIEW],
      },
      {
        label: 'Employees',
        icon: IconUserCheck,
        to: ROUTES.EMPLOYEES,
        color: 'pink',
        requiredPermissions: [PERMISSIONS.EMPLOYEES_READ],
      },
      {
        label: 'Login Accounts',
        icon: IconKey,
        to: ROUTES.ACCOUNTS,
        color: 'red',
        requiredPermissions: [PERMISSIONS.USERS_MANAGE, PERMISSIONS.USERS_MANAGE_STAFF],
      },
    ],
  },
];
