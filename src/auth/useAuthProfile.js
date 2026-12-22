import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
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
          uid: u.uid,
          email,
          role: 'master',
          companyScope: 'both',
          canWrite: true,
          canDelete: true,
          modules: { dashboard: true, customers: true, medicines: true, suppliers: true, purchaseOrders: true },
        });
        setLoading(false);
        return;
      }

      try {
        // 1. Check users/{uid}
        const userRef = doc(db, 'users', u.uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const data = userSnap.data();
          if (data.active === false) {
            setDeniedReason(`Your account (${email}) has been deactivated. Contact a Master Admin.`);
            await signOut(auth);
            setUser(null);
            setProfile(null);
            setIsMaster(false);
          } else {
            const masterFlag = data.role === 'master';
            setUser(u);
            setIsMaster(masterFlag);
            setProfile({
              uid: u.uid,
              email,
              role: data.role || 'employee',
              companyScope: data.companyScope || 'trubeca',
              canWrite: Boolean(data.canWrite),
              canDelete: Boolean(data.canDelete),
              modules: data.modules || { dashboard: true, customers: true, medicines: true, suppliers: false, purchaseOrders: false },
            });
          }
          setLoading(false);
          return;
        }

        // 2. First-time sign-in: check invites/{email} and provision users/{uid}
        const inviteSnap = await getDoc(doc(db, 'invites', email));
        if (inviteSnap.exists() && inviteSnap.data().active !== false) {
          const inv = inviteSnap.data();
          const newProfile = {
            email,
            role: 'employee',
            active: true,
            companyScope: inv.companyScope || 'trubeca',
            canWrite: Boolean(inv.canWrite ?? true),
            canDelete: false,
            modules: inv.modules || { dashboard: true, customers: true, medicines: true, suppliers: false, purchaseOrders: false },
            createdAt: new Date().toISOString(),
          };
          await setDoc(userRef, newProfile);
          setUser(u);
          setIsMaster(false);
          setProfile({ uid: u.uid, ...newProfile });
        } else {
          setDeniedReason(`Access denied for ${email}. Ask a Master Admin to invite your email in Team & Access.`);
          await signOut(auth);
          setUser(null);
          setProfile(null);
          setIsMaster(false);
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
