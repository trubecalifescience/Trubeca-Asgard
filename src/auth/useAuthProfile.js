import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isMasterEmail } from '../config/masters';

export function useAuthProfile() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isMaster, setIsMaster] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deniedReason, setDeniedReason] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setLoading(true);
      setDeniedReason('');
      if (!u) {
        setUser(null);
        setProfile(null);
        setIsMaster(false);
        setLoading(false);
        return;
      }

      const email = (u.email || '').toLowerCase().trim();
      if (isMasterEmail(email)) {
        setUser(u);
        setIsMaster(true);
        setProfile({
          email,
          role: 'master',
          companyScope: 'both',
          canWrite: true,
          modules: { dashboard: true, customers: true, suppliers: true, purchaseOrders: true },
        });
        setLoading(false);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'users', email));
        if (!snap.exists() || snap.data().active === false) {
          setDeniedReason(`Access denied for ${email}. Ask a Master Admin to invite you in Team & Access.`);
          await signOut(auth);
          setUser(null);
          setProfile(null);
          setIsMaster(false);
        } else {
          const data = snap.data();
          setUser(u);
          setIsMaster(false);
          setProfile({
            email,
            role: 'employee',
            companyScope: data.companyScope || 'trubeca',
            canWrite: Boolean(data.canWrite),
            modules: data.modules || { dashboard: true, customers: true, suppliers: false, purchaseOrders: false },
          });
        }
      } catch (err) {
        setDeniedReason(err?.message || 'Unable to verify permissions.');
        setUser(null);
        setProfile(null);
        setIsMaster(false);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  return { user, profile, isMaster, loading, deniedReason };
}
