import ExcelJSModule from 'exceljs/dist/exceljs.min.js';
import JSZip from 'jszip';
import { collection, getDocs } from 'firebase/firestore';
import { getBlob, ref } from 'firebase/storage';
import { db, storage } from '../firebase';
import { SEED_MEDICINES } from '../data/seedMedicines';

const ExcelJS = ExcelJSModule?.Workbook ? ExcelJSModule : window.ExcelJS;

const COMPANIES = [
  { id: 'trubeca', label: 'Trubeca Life Sciences' },
  { id: 'asgard', label: 'Asgard Labs' },
];

function calcPoBreakdown(po) {
  const items = Array.isArray(po.items) && po.items.length > 0 ? po.items : [];
  if (items.length === 0) {
    const total = Number(po.totalAmount || 0);
    return { subtotal: total, devTotal: 0, gstTotal: Number(po.gstTotal || 0), total };
  }
  let subtotal = 0;
  let devTotal = 0;
  let gstTotal = 0;
  items.forEach((it) => {
    const base = Number(it.qtyOrdered || 0) * Number(it.rate || 0);
    const dev = Number(it.devCharge || 0);
    const medGst = (base * Number(it.gstRate ?? 0)) / 100;
    const devGst = (dev * Number(it.devGstRate ?? it.gstRate ?? 0)) / 100;
    subtotal += base;
    devTotal += dev;
    gstTotal += medGst + devGst;
  });
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    devTotal: Math.round(devTotal * 100) / 100,
    gstTotal: Math.round(gstTotal * 100) / 100,
    total: Math.round((subtotal + devTotal + gstTotal) * 100) / 100,
  };
}

function calcPoPaid(po) {
  if (Array.isArray(po.payments) && po.payments.length > 0) {
    return po.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
  }
  return Number(po.advancePaid || 0);
}

function getDaysSinceOrder(dateStr) {
  if (!dateStr) return 0;
  const parts = String(dateStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const orderUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.floor((todayUtc - orderUtc) / 86400000));
}

function matchesSupplier(po, supplier) {
  const legacyIds = Array.isArray(supplier.legacyIds) ? supplier.legacyIds : [];
  if (po.supplierId) {
    return po.supplierId === supplier.id || legacyIds.includes(po.supplierId);
  }
  if (po.supplierCode && supplier.supplierCode) {
    return po.supplierCode === supplier.supplierCode;
  }
  return (po.supplierName || '').trim().toLowerCase() === (supplier.name || '').trim().toLowerCase();
}

function formatContacts(record) {
  if (Array.isArray(record.contacts) && record.contacts.length > 0) {
    return record.contacts
      .filter((c) => c.label || c.phone)
      .map((c) => `${c.label ? `${c.label}: ` : ''}${c.phone || ''}`.trim())
      .join(' | ');
  }
  if (record.contact || record.phone) {
    return `${record.contact ? `${record.contact}: ` : ''}${record.phone || ''}`.trim();
  }
  return '';
}

function safeFileName(str) {
  return String(str || 'file')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
}

function detectImageExtension(contentType, url, name) {
  const hint = `${contentType || ''} ${name || ''} ${url || ''}`.toLowerCase();
  if (hint.includes('png')) return 'png';
  if (hint.includes('jpeg') || hint.includes('jpg')) return 'jpeg';
  if (hint.includes('gif')) return 'gif';
  return null;
}

async function fetchStorageFile(path, url) {
  try {
    if (path) {
      const blob = await getBlob(ref(storage, path));
      const buffer = await blob.arrayBuffer();
      return { buffer, type: blob.type || '' };
    }
  } catch {
    // Fall through to URL fetch
  }
  try {
    if (url) {
      const res = await fetch(url);
      if (res.ok) {
        const blob = await res.blob();
        const buffer = await blob.arrayBuffer();
        return { buffer, type: blob.type || '' };
      }
    }
  } catch {
    // CORS or network block — handled gracefully by keeping clickable URL
  }
  return null;
}

function styleHeaderRow(sheet) {
  const row = sheet.getRow(1);
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  row.alignment = { vertical: 'middle', horizontal: 'left' };
  row.height = 24;
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function runMasterExport({ mode = 'xlsx', onProgress } = {}) {
  const notify = (msg) => onProgress?.(msg);
  notify('Fetching data for Trubeca & Asgard...');

  const allData = {
    trubeca: { pos: [], customers: [], employees: [], medicines: [] },
    asgard: { pos: [], customers: [], employees: [], medicines: [] },
    suppliers: [],
    users: [],
    invites: [],
  };

  for (const comp of COMPANIES) {
    const [poSnap, custSnap, empSnap, medSnap] = await Promise.all([
      getDocs(collection(db, 'companies', comp.id, 'purchaseOrders')),
      getDocs(collection(db, 'companies', comp.id, 'customers')),
      getDocs(collection(db, 'companies', comp.id, 'employees')),
      getDocs(collection(db, 'companies', comp.id, 'medicines')),
    ]);

    allData[comp.id].pos = poSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    allData[comp.id].customers = custSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    allData[comp.id].employees = empSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const fsMeds = medSnap.docs.map((d) => ({ id: d.id, _fromDb: true, ...d.data() }));
    const fsById = new Map(fsMeds.map((m) => [m.id, m]));
    const seedRaw = SEED_MEDICINES[comp.id] || [];
    const mergedSeed = [];
    seedRaw.forEach((m, idx) => {
      const seedId = `seed_${comp.id}_${idx}`;
      const override = fsById.get(seedId);
      if (override?.deleted) return;
      mergedSeed.push(override ? { ...m, ...override, id: seedId, _isSeed: true } : { id: seedId, _isSeed: true, ...m });
    });
    const customOnly = fsMeds.filter(
      (m) => !String(m.id).startsWith(`seed_${comp.id}_`) && !m.deleted
    );
    allData[comp.id].medicines = [...customOnly, ...mergedSeed];
  }

  const [supSnap, usersSnap, invitesSnap] = await Promise.all([
    getDocs(collection(db, 'suppliers')),
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'invites')),
  ]);
  allData.suppliers = supSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  allData.users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  allData.invites = invitesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const mediaQueue = [];
  for (const comp of COMPANIES) {
    allData[comp.id].customers.forEach((c) => {
      Object.entries(c.docs || {}).forEach(([docKey, meta]) => {
        if (meta?.url) {
          mediaQueue.push({
            kind: 'customerDoc',
            companyId: comp.id,
            companyLabel: comp.label,
            customer: c,
            docKey,
            meta,
          });
        }
      });
    });
    allData[comp.id].medicines.forEach((m) => {
      if (m.photoUrl) {
        mediaQueue.push({
          kind: 'medicinePhoto',
          companyId: comp.id,
          companyLabel: comp.label,
          medicine: m,
        });
      }
    });
  }

  const downloadedMedia = new Map();
  let mediaFailedCount = 0;

  if (mediaQueue.length > 0) {
    for (let i = 0; i < mediaQueue.length; i += 1) {
      const item = mediaQueue[i];
      notify(`Downloading photos & documents (${i + 1} / ${mediaQueue.length})...`);
      const path = item.kind === 'customerDoc' ? item.meta.path : item.medicine.photoPath;
      const url = item.kind === 'customerDoc' ? item.meta.url : item.medicine.photoUrl;
      const result = await fetchStorageFile(path, url);
      if (result) {
        downloadedMedia.set(url, result);
      } else {
        mediaFailedCount += 1;
      }
    }
  }

  notify('Building Master Excel workbook...');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Trubeca & Asgard ERP';
  wb.created = new Date();

  // 1. Summary Sheet
  const summarySheet = wb.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Company', key: 'company', width: 26 },
    { header: 'Purchase Orders', key: 'pos', width: 18 },
    { header: 'Total PO Value (₹)', key: 'poValue', width: 20 },
    { header: 'Total Paid (₹)', key: 'paid', width: 18 },
    { header: 'Total Due (₹)', key: 'due', width: 18 },
    { header: 'Customers', key: 'customers', width: 14 },
    { header: 'Suppliers (Shared)', key: 'suppliers', width: 18 },
    { header: 'Sales Executives', key: 'employees', width: 16 },
    { header: 'Medicines', key: 'medicines', width: 14 },
    { header: 'Photos & Docs', key: 'media', width: 16 },
  ];
  styleHeaderRow(summarySheet);

  let grandPoCount = 0;
  let grandPoVal = 0;
  let grandPaid = 0;
  let grandCust = 0;
  let grandEmp = 0;
  let grandMed = 0;

  COMPANIES.forEach((comp) => {
    const d = allData[comp.id];
    const poVal = d.pos.reduce((s, p) => s + calcPoBreakdown(p).total, 0);
    const paid = d.pos.reduce((s, p) => s + calcPoPaid(p), 0);
    const due = Math.max(0, Math.round((poVal - paid) * 100) / 100);
    const mediaCount = mediaQueue.filter((m) => m.companyId === comp.id).length;

    grandPoCount += d.pos.length;
    grandPoVal += poVal;
    grandPaid += paid;
    grandCust += d.customers.length;
    grandEmp += d.employees.length;
    grandMed += d.medicines.length;

    summarySheet.addRow({
      company: comp.label,
      pos: d.pos.length,
      poValue: Math.round(poVal * 100) / 100,
      paid: Math.round(paid * 100) / 100,
      due,
      customers: d.customers.length,
      suppliers: 'Shared',
      employees: d.employees.length,
      medicines: d.medicines.length,
      media: mediaCount,
    });
  });

  const totalRow = summarySheet.addRow({
    company: 'COMBINED TOTAL',
    pos: grandPoCount,
    poValue: Math.round(grandPoVal * 100) / 100,
    paid: Math.round(grandPaid * 100) / 100,
    due: Math.max(0, Math.round((grandPoVal - grandPaid) * 100) / 100),
    customers: grandCust,
    suppliers: allData.suppliers.length,
    employees: grandEmp,
    medicines: grandMed,
    media: mediaQueue.length,
  });
  totalRow.font = { bold: true };
  totalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };

  // 2. Purchase Orders Sheet
  const poSheet = wb.addWorksheet('Purchase Orders');
  poSheet.columns = [
    { header: 'Company', key: 'company', width: 22 },
    { header: 'PO Number', key: 'poNumber', width: 18 },
    { header: 'Supplier ID', key: 'supplierCode', width: 16 },
    { header: 'Supplier Name', key: 'supplierName', width: 26 },
    { header: 'Order Date', key: 'orderDate', width: 14 },
    { header: 'Days Since Order', key: 'daysElapsed', width: 16 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Shipped', key: 'shipped', width: 10 },
    { header: 'Sent on Portal', key: 'sentOnPortal', width: 14 },
    { header: 'Subtotal (₹)', key: 'subtotal', width: 15 },
    { header: 'Dev Charges (₹)', key: 'devTotal', width: 15 },
    { header: 'Total GST (₹)', key: 'gstTotal', width: 15 },
    { header: 'Grand Total (₹)', key: 'total', width: 16 },
    { header: 'Paid (₹)', key: 'paid', width: 15 },
    { header: 'Balance Due (₹)', key: 'due', width: 16 },
    { header: 'Notes', key: 'notes', width: 32 },
  ];
  styleHeaderRow(poSheet);

  // 3. PO Line Items Sheet (with per-medicine Expected Delivery & Days Elapsed)
  const poItemsSheet = wb.addWorksheet('PO Line Items');
  poItemsSheet.columns = [
    { header: 'Company', key: 'company', width: 22 },
    { header: 'PO Number', key: 'poNumber', width: 18 },
    { header: 'Supplier Name', key: 'supplierName', width: 24 },
    { header: 'Order Date', key: 'orderDate', width: 14 },
    { header: 'Days Since Order', key: 'daysElapsed', width: 16 },
    { header: 'Medicine', key: 'medicine', width: 28 },
    { header: 'Expected Delivery', key: 'expectedDeliveryDate', width: 18 },
    { header: 'Qty Ordered', key: 'qtyOrdered', width: 13 },
    { header: 'Rate (₹)', key: 'rate', width: 12 },
    { header: 'Med GST %', key: 'gstRate', width: 12 },
    { header: 'Dev Charge (₹)', key: 'devCharge', width: 15 },
    { header: 'Dev GST %', key: 'devGstRate', width: 12 },
    { header: 'Line Total (₹)', key: 'lineTotal', width: 16 },
    { header: 'Shipped', key: 'shipped', width: 10 },
  ];
  styleHeaderRow(poItemsSheet);

  // 4. PO Payments Sheet
  const poPaySheet = wb.addWorksheet('PO Payments');
  poPaySheet.columns = [
    { header: 'Company', key: 'company', width: 22 },
    { header: 'PO Number', key: 'poNumber', width: 18 },
    { header: 'Supplier Name', key: 'supplierName', width: 24 },
    { header: 'Payment Date', key: 'date', width: 14 },
    { header: 'Mode', key: 'mode', width: 16 },
    { header: 'Amount (₹)', key: 'amount', width: 15 },
    { header: 'Notes / Reference', key: 'note', width: 42 },
  ];
  styleHeaderRow(poPaySheet);

  COMPANIES.forEach((comp) => {
    allData[comp.id].pos.forEach((p) => {
      const bk = calcPoBreakdown(p);
      const paid = calcPoPaid(p);
      const ordDate = p.orderDate || p.createdAt?.slice(0, 10) || '';
      const daysElapsed = getDaysSinceOrder(ordDate);

      poSheet.addRow({
        company: comp.label,
        poNumber: p.poNumber || '',
        supplierCode: p.supplierCode || '',
        supplierName: p.supplierName || '',
        orderDate: ordDate,
        daysElapsed,
        status: p.status || 'Pending',
        shipped: p.shipped || p.status === 'Shipped' ? 'Yes' : 'No',
        sentOnPortal: p.sentOnPortal ? 'Yes' : 'No',
        subtotal: bk.subtotal,
        devTotal: bk.devTotal,
        gstTotal: bk.gstTotal,
        total: bk.total,
        paid,
        due: Math.max(0, Math.round((bk.total - paid) * 100) / 100),
        notes: p.notes || '',
      });

      const items = Array.isArray(p.items) ? p.items : [];
      items.forEach((it) => {
        const base = Number(it.qtyOrdered || 0) * Number(it.rate || 0);
        const dev = Number(it.devCharge || 0);
        const medGstPct = Number(it.gstRate ?? 0);
        const devGstPct = Number(it.devGstRate ?? it.gstRate ?? 0);
        const lineTotal = Math.round((base + dev + (base * medGstPct) / 100 + (dev * devGstPct) / 100) * 100) / 100;
        poItemsSheet.addRow({
          company: comp.label,
          poNumber: p.poNumber || '',
          supplierName: p.supplierName || '',
          orderDate: ordDate,
          daysElapsed,
          medicine: it.medicine || '',
          expectedDeliveryDate: it.expectedDeliveryDate || p.expectedDeliveryDate || '',
          qtyOrdered: Number(it.qtyOrdered || 0),
          rate: Number(it.rate || 0),
          gstRate: medGstPct,
          devCharge: dev,
          devGstRate: devGstPct,
          lineTotal,
          shipped: it.shipped ? 'Yes' : 'No',
        });
      });

      const payments = Array.isArray(p.payments) ? p.payments : [];
      payments.forEach((pay) => {
        poPaySheet.addRow({
          company: comp.label,
          poNumber: p.poNumber || '',
          supplierName: p.supplierName || '',
          date: pay.date || '',
          mode: pay.mode || '',
          amount: Number(pay.amount || 0),
          note: pay.note || '',
        });
      });
    });
  });

  // 5. Customers Sheet (with separate Address, City, State, Pin Code)
  const custSheet = wb.addWorksheet('Customers');
  custSheet.columns = [
    { header: 'Company', key: 'company', width: 22 },
    { header: 'Customer ID', key: 'customerCode', width: 16 },
    { header: 'Party Name', key: 'name', width: 28 },
    { header: 'Sales Executive', key: 'salesExecutive', width: 20 },
    { header: 'Deal Given', key: 'dealGiven', width: 20 },
    { header: 'Contacts & Designations', key: 'contacts', width: 36 },
    { header: 'Email', key: 'email', width: 26 },
    { header: 'Address', key: 'address', width: 32 },
    { header: 'City', key: 'city', width: 18 },
    { header: 'State', key: 'state', width: 18 },
    { header: 'Pin Code', key: 'pincode', width: 12 },
    { header: 'GST No.', key: 'gstNo', width: 20 },
    { header: 'Drug License No.', key: 'dlNo', width: 20 },
    { header: 'FSSAI No.', key: 'fssaiNo', width: 20 },
    { header: 'PAN No.', key: 'panNo', width: 16 },
    { header: 'Govt ID No.', key: 'aadhaarNo', width: 18 },
    { header: 'Notes', key: 'notes', width: 32 },
    { header: 'Uploaded Docs Count', key: 'docsCount', width: 18 },
  ];
  styleHeaderRow(custSheet);

  // 6. Customer Documents Sheet
  const docsSheet = wb.addWorksheet('Customer Documents');
  docsSheet.columns = [
    { header: 'Company', key: 'company', width: 22 },
    { header: 'Customer ID', key: 'customerCode', width: 16 },
    { header: 'Customer Name', key: 'customerName', width: 26 },
    { header: 'Document Name', key: 'docLabel', width: 24 },
    { header: 'File Name', key: 'fileName', width: 28 },
    { header: 'Uploaded At', key: 'uploadedAt', width: 20 },
    { header: 'Direct Link', key: 'link', width: 45 },
    { header: 'Photo Preview', key: 'preview', width: 22 },
  ];
  styleHeaderRow(docsSheet);

  COMPANIES.forEach((comp) => {
    allData[comp.id].customers.forEach((c) => {
      const docsEntries = Object.entries(c.docs || {}).filter(([, m]) => m?.url);
      const deal = c.dealGiven || (Number(c.discountPct || 0) > 0 ? `${c.discountPct}%` : '');
      custSheet.addRow({
        company: comp.label,
        customerCode: c.customerCode || '',
        name: c.name || '',
        salesExecutive: c.salesExecutive || '',
        dealGiven: deal,
        contacts: formatContacts(c),
        email: c.email || '',
        address: c.address || '',
        city: c.city || '',
        state: c.state || '',
        pincode: c.pincode || '',
        gstNo: c.gstNo || '',
        dlNo: c.dlNo || '',
        fssaiNo: c.fssaiNo || '',
        panNo: c.panNo || '',
        aadhaarNo: c.aadhaarNo || '',
        notes: c.notes || '',
        docsCount: docsEntries.length,
      });

      docsEntries.forEach(([docKey, meta]) => {
        const row = docsSheet.addRow({
          company: comp.label,
          customerCode: c.customerCode || '',
          customerName: c.name || '',
          docLabel: meta.label || docKey.toUpperCase(),
          fileName: meta.name || '',
          uploadedAt: meta.uploadedAt ? meta.uploadedAt.slice(0, 10) : '',
          link: { text: 'Open File', hyperlink: meta.url },
          preview: '',
        });
        row.getCell('link').font = { color: { argb: 'FF0284C7' }, underline: true };

        const fileData = downloadedMedia.get(meta.url);
        const ext = fileData ? detectImageExtension(fileData.type, meta.url, meta.name) : null;
        if (fileData && ext) {
          const imgId = wb.addImage({ buffer: fileData.buffer, extension: ext });
          row.height = 76;
          docsSheet.addImage(imgId, {
            tl: { col: 7.1, row: row.number - 0.9 },
            ext: { width: 92, height: 92 },
          });
        }
      });
    });
  });

  // 7. Shared Suppliers Sheet
  const supSheet = wb.addWorksheet('Suppliers (Shared)');
  supSheet.columns = [
    { header: 'Supplier ID', key: 'supplierCode', width: 16 },
    { header: 'Supplier Name', key: 'name', width: 28 },
    { header: 'Contacts & Designations', key: 'contacts', width: 36 },
    { header: 'Email', key: 'email', width: 26 },
    { header: 'GST No.', key: 'gstNo', width: 20 },
    { header: 'Address', key: 'address', width: 30 },
    { header: 'Payment Terms', key: 'terms', width: 18 },
    { header: 'Trubeca POs', key: 'trbCount', width: 13 },
    { header: 'Trubeca Spend (₹)', key: 'trbSpend', width: 18 },
    { header: 'Asgard POs', key: 'asgCount', width: 13 },
    { header: 'Asgard Spend (₹)', key: 'asgSpend', width: 18 },
    { header: 'Total POs', key: 'poCount', width: 12 },
    { header: 'Total Spend (₹)', key: 'poSpend', width: 18 },
  ];
  styleHeaderRow(supSheet);

  allData.suppliers.forEach((s) => {
    const trbMatches = allData.trubeca.pos.filter((p) => matchesSupplier(p, s));
    const asgMatches = allData.asgard.pos.filter((p) => matchesSupplier(p, s));
    const trbSpend = trbMatches.reduce((sum, p) => sum + calcPoBreakdown(p).total, 0);
    const asgSpend = asgMatches.reduce((sum, p) => sum + calcPoBreakdown(p).total, 0);
    supSheet.addRow({
      supplierCode: s.supplierCode || '',
      name: s.name || '',
      contacts: formatContacts(s),
      email: s.email || '',
      gstNo: s.gstNo || '',
      address: s.address || '',
      terms: s.terms || '',
      trbCount: trbMatches.length,
      trbSpend: Math.round(trbSpend * 100) / 100,
      asgCount: asgMatches.length,
      asgSpend: Math.round(asgSpend * 100) / 100,
      poCount: trbMatches.length + asgMatches.length,
      poSpend: Math.round((trbSpend + asgSpend) * 100) / 100,
    });
  });

  // 8. Sales Executives Sheet
  const empSheet = wb.addWorksheet('Sales Executives');
  empSheet.columns = [
    { header: 'Company', key: 'company', width: 22 },
    { header: 'Sales Executive Name', key: 'name', width: 26 },
    { header: 'Designation', key: 'designation', width: 22 },
    { header: 'Phone', key: 'phone', width: 18 },
    { header: 'Customers Brought', key: 'customersCount', width: 18 },
  ];
  styleHeaderRow(empSheet);

  COMPANIES.forEach((comp) => {
    const compCusts = allData[comp.id].customers;
    allData[comp.id].employees.forEach((e) => {
      const eName = (e.name || '').trim().toLowerCase();
      const count = compCusts.filter(
        (c) =>
          (c.salesExecutiveId && c.salesExecutiveId === e.id) ||
          (c.salesExecutive || '').trim().toLowerCase() === eName
      ).length;
      empSheet.addRow({
        company: comp.label,
        name: e.name || '',
        designation: e.designation || 'Sales Executive',
        phone: e.phone || '',
        customersCount: count,
      });
    });
  });

  // 9. Medicines Sheet
  const medSheet = wb.addWorksheet('Medicines');
  medSheet.columns = [
    { header: 'Company', key: 'company', width: 22 },
    { header: 'Product Name', key: 'name', width: 28 },
    { header: 'Composition', key: 'composition', width: 42 },
    { header: 'Pack Size', key: 'packSize', width: 14 },
    { header: 'Packing Style', key: 'packingStyle', width: 16 },
    { header: 'Category', key: 'category', width: 20 },
    { header: 'MRP (₹)', key: 'mrp', width: 12 },
    { header: 'Trade Rate (₹)', key: 'rate', width: 14 },
    { header: 'Photo Link', key: 'photoLink', width: 32 },
    { header: 'Photo Preview', key: 'preview', width: 20 },
  ];
  styleHeaderRow(medSheet);

  COMPANIES.forEach((comp) => {
    allData[comp.id].medicines.forEach((m) => {
      const row = medSheet.addRow({
        company: comp.label,
        name: m.name || '',
        composition: m.composition || '',
        packSize: m.packSize || '',
        packingStyle: m.packingStyle || '',
        category: m.category || '',
        mrp: Number(m.mrp || 0),
        rate: Number(m.rate || 0),
        photoLink: m.photoUrl ? { text: 'Open Photo', hyperlink: m.photoUrl } : '',
        preview: '',
      });

      if (m.photoUrl) {
        row.getCell('photoLink').font = { color: { argb: 'FF0284C7' }, underline: true };
        const fileData = downloadedMedia.get(m.photoUrl);
        const ext = fileData ? detectImageExtension(fileData.type, m.photoUrl, m.name) : null;
        if (fileData && ext) {
          const imgId = wb.addImage({ buffer: fileData.buffer, extension: ext });
          row.height = 70;
          medSheet.addImage(imgId, {
            tl: { col: 9.1, row: row.number - 0.9 },
            ext: { width: 84, height: 84 },
          });
        }
      }
    });
  });

  // 10. Team & Access Sheet
  const teamSheet = wb.addWorksheet('Team & Access');
  teamSheet.columns = [
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Role', key: 'role', width: 14 },
    { header: 'Active', key: 'active', width: 10 },
    { header: 'Company Scope', key: 'companyScope', width: 16 },
    { header: 'Can Add/Upload', key: 'canWrite', width: 16 },
    { header: 'Allowed Modules', key: 'modules', width: 36 },
  ];
  styleHeaderRow(teamSheet);

  const seenEmails = new Set();
  [...allData.users, ...allData.invites].forEach((u) => {
    const email = (u.email || u.id || '').toLowerCase().trim();
    if (!email || seenEmails.has(email)) return;
    seenEmails.add(email);
    const mods = Object.entries(u.modules || {})
      .filter(([, v]) => v)
      .map(([k]) => k)
      .join(', ');
    teamSheet.addRow({
      email,
      role: u.role || 'employee',
      active: u.active === false ? 'Paused' : 'Active',
      companyScope: u.companyScope || 'trubeca',
      canWrite: u.canWrite ? 'Yes' : 'No',
      modules: mods,
    });
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const excelBuffer = await wb.xlsx.writeBuffer();

  if (mode === 'zip') {
    notify('Packaging Master Excel + all photos & PDFs into ZIP...');
    const zip = new JSZip();
    zip.file(`Trubeca-Asgard-Master-ERP-${dateStamp}.xlsx`, excelBuffer);

    mediaQueue.forEach((item, idx) => {
      const url = item.kind === 'customerDoc' ? item.meta.url : item.medicine.photoUrl;
      const fileData = downloadedMedia.get(url);
      if (!fileData) return;

      const compFolder = item.companyId === 'asgard' ? 'Asgard' : 'Trubeca';
      if (item.kind === 'customerDoc') {
        const custFolder = safeFileName(`${item.customer.customerCode || 'CUST'}_${item.customer.name}`);
        const origExt = (item.meta.name || '').split('.').pop() || (fileData.type.includes('pdf') ? 'pdf' : 'jpg');
        const fname = `${safeFileName(item.meta.label || item.docKey)}_${idx + 1}.${origExt}`;
        zip.file(`Media/${compFolder}/Customers/${custFolder}/${fname}`, fileData.buffer);
      } else {
        const ext = detectImageExtension(fileData.type, url, item.medicine.name) || 'jpg';
        const fname = `${safeFileName(item.medicine.name)}.${ext}`;
        zip.file(`Media/${compFolder}/Medicines/${fname}`, fileData.buffer);
      }
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(zipBlob, `Trubeca-Asgard-Full-Backup-${dateStamp}.zip`);
  } else {
    const excelBlob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerDownload(excelBlob, `Trubeca-Asgard-Master-ERP-${dateStamp}.xlsx`);
  }

  return {
    totalMedia: mediaQueue.length,
    downloadedCount: downloadedMedia.size,
    mediaFailedCount,
  };
}
