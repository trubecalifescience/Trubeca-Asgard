import { useEffect, useState } from 'react';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { FileUp, Trash2, ExternalLink } from 'lucide-react';
import { db } from '../firebase';
import { uploadCustomerComplianceDoc } from '../services/customerDocs';

const EMPTY_FORM = {
  firmName: '',
  contactPerson: '',
  phone: '',
  city: '',
  gstin: '',
  drugLicense20B: '',
  drugLicense21B: '',
  fssaiNo: '',
  panNo: '',
  aadhaarRef: '',
  creditDays: '30',
  defaultSellingRate: '',
  notes: '',
};

const DOC_TYPES = [
  { key: 'gst', label: 'GST' },
  { key: 'drug_license', label: 'Drug License' },
  { key: 'fssai', label: 'FSSAI' },
  { key: 'pan', label: 'PAN' },
  { key: 'aadhaar', label: 'Aadhaar' },
];

export default function CustomersModule({ companyId, isMaster, canWrite }) {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingId, setUploadingId] = useState('');

  async function loadCustomers() {
    const snap = await getDocs(collection(db, 'companies', companyId, 'customers'));
    setCustomers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }

  useEffect(() => {
    loadCustomers();
  }, [companyId]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!canWrite && !isMaster) return;

    await addDoc(collection(db, 'companies', companyId, 'customers'), {
      ...form,
      creditDays: Number(form.creditDays) || 0,
      defaultSellingRate: Number(form.defaultSellingRate) || 0,
      docs: {},
      createdAt: serverTimestamp(),
    });

    setForm(EMPTY_FORM);
    await loadCustomers();
  }

  async function handleDocUpload(customerId, docType, file) {
    if (!file) return;
    setUploadingId(`${customerId}-${docType}`);
    try {
      const uploaded = await uploadCustomerComplianceDoc({
        companyId,
        customerId,
        docType,
        file,
      });
      await updateDoc(doc(db, 'companies', companyId, 'customers', customerId), {
        [`docs.${docType}`]: uploaded,
      });
      await loadCustomers();
    } finally {
      setUploadingId('');
    }
  }

  async function handleDelete(customerId) {
    if (!isMaster) return;
    await deleteDoc(doc(db, 'companies', companyId, 'customers', customerId));
    await loadCustomers();
  }

  return (
    <div className="space-y-6">
      {(isMaster || canWrite) && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-white font-semibold">Add Customer ({companyId.toUpperCase()})</h2>
            {!isMaster && (
              <span className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg">
                Employee mode: Add & upload only (cannot delete)
              </span>
            )}
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            {Object.keys(EMPTY_FORM).map((key) => (
              <input
                key={key}
                required={key === 'firmName'}
                placeholder={
                  key === 'aadhaarRef'
                    ? 'Aadhaar Card Ref / Note'
                    : key === 'panNo'
                    ? 'PAN Number'
                    : key === 'fssaiNo'
                    ? 'FSSAI License No.'
                    : key
                }
                value={form[key]}
                onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              />
            ))}
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500"
          >
            Save Customer
          </button>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {customers.map((c) => (
          <div key={c.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-white font-semibold">{c.firmName}</h3>
                <p className="text-xs text-slate-400">
                  {c.contactPerson} • {c.phone} • {c.city}
                </p>
                <p className="text-xs text-emerald-400 mt-1">
                  Rate: ₹{c.defaultSellingRate || 0} • Credit: {c.creditDays || 0} days
                </p>
              </div>
              {isMaster && (
                <button
                  onClick={() => handleDelete(c.id)}
                  className="text-rose-400 hover:text-rose-300"
                  title="Master Admin Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="text-xs text-slate-300 grid grid-cols-2 gap-1">
              <div>GSTIN: {c.gstin || '—'}</div>
              <div>PAN: {c.panNo || '—'}</div>
              <div>
                DL 20B/21B: {c.drugLicense20B || '—'} / {c.drugLicense21B || '—'}
              </div>
              <div>FSSAI: {c.fssaiNo || '—'}</div>
              <div className="col-span-2">Aadhaar Ref: {c.aadhaarRef || '—'}</div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {DOC_TYPES.map(({ key, label }) => {
                const existing = c.docs?.[key];
                return (
                  <div key={key} className="flex items-center gap-1">
                    {(isMaster || canWrite) && (
                      <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white cursor-pointer flex items-center gap-1">
                        <FileUp className="w-3.5 h-3.5" />
                        <span>{uploadingId === `${c.id}-${key}` ? 'Compressing...' : label}</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={(e) => handleDocUpload(c.id, key, e.target.files?.[0])}
                        />
                      </label>
                    )}
                    {existing?.url && (
                      <a
                        href={existing.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs flex items-center gap-1"
                      >
                        View <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
