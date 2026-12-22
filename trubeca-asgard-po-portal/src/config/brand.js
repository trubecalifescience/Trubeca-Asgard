// Edit company branding for both companies in ONE place here.
// Place logos in: public/logo-trubeca.png and public/logo-asgard.png
export const COMPANIES = {
  trubeca: {
    id: 'trubeca',
    name: 'Trubeca™',
    portalTitle: 'Trubeca™ PO Portal',
    tagline: 'Lifesciences • Pharmaceutical Purchase Order System',
    logoPath: '/logo-trubeca.png',
    footerText: '© 2026 Trubeca™. All rights reserved.',
    address: 'Pharmaceutical Procurement Division, India',
    email: 'procurement@trubeca.com',
    phone: '+91 98765 43210',
    accentRgb: [0, 140, 201],
    headerRgb: [0, 116, 168],
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    sidebarBg: 'from-slate-900 via-brand-900 to-slate-900',
    activeNav: 'from-brand-500 to-tealbrand-600',
    buttonGradient: 'from-brand-600 to-tealbrand-600 hover:from-brand-700 hover:to-tealbrand-700',
    modalHeader: 'from-brand-700 to-tealbrand-700',
  },
  asgard: {
    id: 'asgard',
    name: 'Asgard',
    portalTitle: 'Asgard PO Portal',
    tagline: 'Pharmaceuticals • Purchase Order Management System',
    logoPath: '/logo-asgard.png',
    footerText: '© 2026 Asgard. All rights reserved.',
    address: 'Pharmaceutical Procurement Division, India',
    email: 'procurement@asgardpharma.com',
    phone: '+91 98765 43210',
    accentRgb: [30, 64, 175],
    headerRgb: [29, 78, 216],
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    sidebarBg: 'from-slate-950 via-blue-950 to-slate-900',
    activeNav: 'from-blue-600 to-slate-600',
    buttonGradient: 'from-blue-700 to-slate-700 hover:from-blue-800 hover:to-slate-800',
    modalHeader: 'from-blue-800 to-slate-700',
  },
  combined: {
    id: 'combined',
    name: 'Trubeca™ & Asgard',
    portalTitle: 'Combined PO Portal — Trubeca™ & Asgard',
    tagline: 'Unified Multi-Company Purchase Order Portal',
    logoPath: '/logo-trubeca.png',
    footerText: '© 2026 Trubeca™ & Asgard. All rights reserved.',
    address: 'Pharmaceutical Procurement Division, India',
    email: 'procurement@trubeca.com',
    phone: '+91 98765 43210',
    accentRgb: [15, 118, 110],
    headerRgb: [15, 23, 42],
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-200',
    sidebarBg: 'from-slate-900 via-slate-800 to-blue-950',
    activeNav: 'from-brand-600 to-blue-700',
    buttonGradient: 'from-slate-800 to-blue-700 hover:from-slate-900 hover:to-blue-800',
    modalHeader: 'from-slate-800 to-blue-800',
  },
};

export function getCompanyMeta(companyId) {
  return COMPANIES[companyId] || COMPANIES.trubeca;
}

export const BRAND = COMPANIES.trubeca;
