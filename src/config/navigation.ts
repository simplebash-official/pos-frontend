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
  IconPigMoney,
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
import { NAV_COLOR } from '@/styles/colors';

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
    color: NAV_COLOR.dashboard,
  },
  {
    label: 'Billing',
    icon: IconCashRegister,
    to: ROUTES.BILLING,
    color: NAV_COLOR.billing,
  },
  {
    label: 'Jobs',
    icon: IconHammer,
    to: ROUTES.JOBS,
    color: NAV_COLOR.jobs,
  },
];

/** Ordered from most to least used. */
export const NAV_CATEGORIES: NavCategoryGroup[] = [
  {
    id: 'sales',
    title: 'Sales',
    icon: IconShoppingCart,
    color: NAV_COLOR.sales,
    items: [
      {
        label: 'Invoices',
        icon: IconFileDollar,
        to: ROUTES.INVOICES,
        color: NAV_COLOR.invoices,
      },
      {
        label: 'Customers',
        icon: IconUsers,
        to: ROUTES.CUSTOMERS,
        color: NAV_COLOR.customers,
      },
      {
        label: 'Warranties',
        icon: IconShieldCheck,
        to: ROUTES.WARRANTIES,
        color: NAV_COLOR.warranties,
        requiredPermissions: [PERMISSIONS.WARRANTIES_VIEW],
      },
      {
        label: 'Quotations',
        icon: IconMessage2Dollar,
        to: ROUTES.QUOTATIONS,
        color: NAV_COLOR.quotations,
        requiredPermissions: [PERMISSIONS.QUOTATIONS_MANAGE],
      },
    ],
  },
  {
    id: 'stock',
    title: 'Stock',
    icon: IconBox,
    color: NAV_COLOR.stock,
    items: [
      {
        label: 'Items & Stock',
        icon: IconPackage,
        to: ROUTES.INVENTORY,
        color: NAV_COLOR.items,
      },
      {
        label: 'Suppliers',
        icon: IconTruckDelivery,
        to: ROUTES.SUPPLIERS,
        color: NAV_COLOR.suppliers,
        adminOnly: true,
      },
      {
        label: 'Labels',
        icon: IconTags,
        to: ROUTES.LABELS,
        color: NAV_COLOR.labels,
        requiredPermissions: [PERMISSIONS.INVENTORY_WRITE],
      },
    ],
  },
  {
    id: 'money',
    title: 'Money',
    icon: IconCoins,
    color: NAV_COLOR.money,
    items: [
      {
        label: 'Cash Shifts',
        icon: IconClockDollar,
        to: ROUTES.SHIFTS,
        color: NAV_COLOR.shifts,
        requiredPermissions: [PERMISSIONS.REGISTER_SESSIONS_VIEW],
      },
      {
        label: 'Expenses',
        icon: IconWallet,
        to: ROUTES.EXPENSES,
        color: NAV_COLOR.expenses,
        requiredPermissions: [PERMISSIONS.EXPENSES_VIEW],
      },
      {
        label: 'Income',
        icon: IconCashBanknote,
        to: ROUTES.INCOME,
        color: NAV_COLOR.income,
        requiredPermissions: [PERMISSIONS.INCOME_VIEW],
      },
      {
        label: 'Dues & Advances',
        icon: IconReportMoney,
        to: ROUTES.BALANCES,
        color: NAV_COLOR.balances,
        requiredPermissions: [PERMISSIONS.BALANCES_VIEW],
      },
      {
        label: 'Advances Held',
        icon: IconPigMoney,
        to: ROUTES.HELD_ADVANCES,
        color: NAV_COLOR.balances,
        requiredPermissions: [PERMISSIONS.ADVANCES_VIEW],
      },
      {
        label: 'Cash & Bank',
        icon: IconBuildingBank,
        to: ROUTES.MONEY_ACCOUNTS,
        color: NAV_COLOR.accounts,
        requiredPermissions: [PERMISSIONS.ACCOUNTS_VIEW],
      },
    ],
  },
  {
    id: 'business',
    title: 'Business',
    icon: IconChartPie,
    color: NAV_COLOR.business,
    items: [
      {
        label: 'Reports',
        icon: IconChartBar,
        to: ROUTES.REPORTS,
        color: NAV_COLOR.reports,
        requiredPermissions: [PERMISSIONS.REPORTS_VIEW],
      },
      {
        label: 'Money Reports',
        icon: IconChartHistogram,
        to: ROUTES.MONEY_REPORTS,
        color: NAV_COLOR.moneyReports,
        requiredPermissions: [PERMISSIONS.REPORTS_VIEW],
      },
      {
        label: 'Employees',
        icon: IconUserCheck,
        to: ROUTES.EMPLOYEES,
        color: NAV_COLOR.employees,
        requiredPermissions: [PERMISSIONS.EMPLOYEES_READ],
      },
      {
        label: 'Login Accounts',
        icon: IconKey,
        to: ROUTES.ACCOUNTS,
        color: NAV_COLOR.logins,
        requiredPermissions: [PERMISSIONS.USERS_MANAGE, PERMISSIONS.USERS_MANAGE_STAFF],
      },
    ],
  },
];
