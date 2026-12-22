import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import trubecaMedicines from '../data/medicines.json';
import asgardMedicines from '../data/asgardMedicines.json';
import { SAMPLE_POS, SAMPLE_SUPPLIERS } from '../data/sampleData';

function getLocalKey(uid) {
  return `trubeca_asgard_portal_v2_${uid || 'local'}`;
}

export function getDefaultState() {
  return {
    pos: SAMPLE_POS,
    suppliers: SAMPLE_SUPPLIERS,
    medicinesTrubeca: trubecaMedicines,
    medicinesAsgard: asgardMedicines,
    trash: {
      pos: [],
      suppliers: [],
      medicinesTrubeca: [],
      medicinesAsgard: [],
    },
    sampleCleared: false,
  };
}

function normalizeState(raw) {
  const def = getDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  const sampleCleared = Boolean(raw.sampleCleared);
  return {
    pos: Array.isArray(raw.pos) ? raw.pos : sampleCleared ? [] : def.pos,
    suppliers: Array.isArray(raw.suppliers) ? raw.suppliers : sampleCleared ? [] : def.suppliers,
    medicinesTrubeca:
      Array.isArray(raw.medicinesTrubeca) && raw.medicinesTrubeca.length > 0
        ? raw.medicinesTrubeca
        : trubecaMedicines,
    medicinesAsgard: Array.isArray(raw.medicinesAsgard) ? raw.medicinesAsgard : asgardMedicines,
    trash: {
      pos: Array.isArray(raw.trash?.pos) ? raw.trash.pos : [],
      suppliers: Array.isArray(raw.trash?.suppliers) ? raw.trash.suppliers : [],
      medicinesTrubeca: Array.isArray(raw.trash?.medicinesTrubeca) ? raw.trash.medicinesTrubeca : [],
      medicinesAsgard: Array.isArray(raw.trash?.medicinesAsgard) ? raw.trash.medicinesAsgard : [],
    },
    sampleCleared,
  };
}

export async function loadUserData(uid) {
  if (isFirebaseConfigured && db && uid) {
    try {
      const ref = doc(db, 'users', uid, 'portal', 'state');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const normalized = normalizeState(snap.data());
        try {
          localStorage.setItem(getLocalKey(uid), JSON.stringify(normalized));
        } catch {
          // ignore quota errors
        }
        return { data: normalized, source: 'cloud' };
      }
      // First login for this user — initialize their private cloud workspace
      const initial = getDefaultState();
      await setDoc(ref, { ...initial, updatedAt: new Date().toISOString() });
      return { data: initial, source: 'cloud' };
    } catch (err) {
      console.error('Firestore load failed, falling back to local cache:', err);
    }
  }

  try {
    const cached = localStorage.getItem(getLocalKey(uid));
    if (cached) return { data: normalizeState(JSON.parse(cached)), source: 'local' };
  } catch {
    // ignore parse error
  }
  return { data: getDefaultState(), source: 'local' };
}

export async function saveUserData(uid, state) {
  const payload = {
    pos: state.pos,
    suppliers: state.suppliers,
    medicinesTrubeca: state.medicinesTrubeca,
    medicinesAsgard: state.medicinesAsgard,
    trash: state.trash,
    sampleCleared: Boolean(state.sampleCleared),
    updatedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(getLocalKey(uid), JSON.stringify(payload));
  } catch (err) {
    console.error('Local cache save error:', err);
  }

  if (isFirebaseConfigured && db && uid) {
    const ref = doc(db, 'users', uid, 'portal', 'state');
    await setDoc(ref, payload);
  }
}

export function hasSampleData(pos, suppliers) {
  return pos.some((p) => p.isSample) || suppliers.some((s) => s.isSample);
}
