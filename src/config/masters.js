export const MASTER_EMAILS = [
  'mohan.bansal@gmail.com',
  'shivzrk@gmail.com',
];

export function isMasterEmail(email) {
  if (!email) return false;
  return MASTER_EMAILS.includes(email.trim().toLowerCase());
}

export const DEFAULT_MODULES = {
  customers: true,
  rates: false,
  medicines: false,
  purchaseOrders: false,
  suppliers: false,
  trash: false,
};

export const ROLE_PRESETS = {
  customers_only: {
    label: 'Customers Only (Add Only)',
    companyScope: 'trubeca',
    modules: {
      customers: true,
      rates: false,
      medicines: false,
      purchaseOrders: false,
      suppliers: false,
      trash: false,
    },
    canWrite: true,
    canDelete: false,
  },
  trubeca_staff: {
    label: 'Trubeca Staff (Customers + Rates)',
    companyScope: 'trubeca',
    modules: {
      customers: true,
      rates: true,
      medicines: true,
      purchaseOrders: false,
      suppliers: false,
      trash: false,
    },
    canWrite: true,
    canDelete: false,
  },
  asgard_staff: {
    label: 'Asgard Staff (Customers + Rates)',
    companyScope: 'asgard',
    modules: {
      customers: true,
      rates: true,
      medicines: true,
      purchaseOrders: false,
      suppliers: false,
      trash: false,
    },
    canWrite: true,
    canDelete: false,
  },
  both_no_costs: {
    label: 'Both Companies (No PO / Purchase Costs)',
    companyScope: 'both',
    modules: {
      customers: true,
      rates: true,
      medicines: true,
      purchaseOrders: false,
      suppliers: false,
      trash: false,
    },
    canWrite: true,
    canDelete: false,
  },
};

export const DEFAULT_EMPLOYEE_PROFILE = {
  role: 'employee',
  active: true,
  companyScope: 'trubeca',
  modules: { ...DEFAULT_MODULES },
  canWrite: true,
  canDelete: false,
};
