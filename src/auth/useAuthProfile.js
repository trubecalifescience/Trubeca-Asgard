import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { isMasterEmail } from '../config/masters';

export function useAuthProfile() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isMaster, setIsMaster] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deniedReason, setDeniedReason] = useState('');

  useEffect(() => {
    let unsubProfile = null;

    const clearProfileListener = () => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
    };

    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      clearProfileListener();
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
          modules: {
            dashboard: true,
            customers: true,
            medicines: true,
            suppliers: true,
            purchaseOrders: true,
          },
        });
        setLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', u.uid);
        const userSnap = await getDoc(userRef);

        // First-time sign-in: check invites/{email} and provision users/{uid}
        if (!userSnap.exists()) {
          const inviteSnap = await getDoc(doc(db, 'invites', email));
          if (!inviteSnap.exists() || inviteSnap.data().active === false) {
            setDeniedReason(`Access denied for ${email}. Ask a Master Admin to invite your email in Team & Access.`);
            await signOut(auth);
            setUser(null);
            setProfile(null);
            setIsMaster(false);
            setLoading(false);
            return;
          }

          const inv = inviteSnap.data();
          await setDoc(userRef, {
            email,
            role: 'employee',
            active: true,
            companyScope: inv.companyScope || 'trubeca',
            canWrite: Boolean(inv.canWrite ?? true),
            canDelete: false,
            modules: inv.modules || {
              dashboard: true,
              customers: true,
              medicines: true,
              suppliers: false,
              purchaseOrders: false,
            },
            createdAt: new Date().toISOString(),
          });
        }

        // Live listener: instantly signs out if revoked/paused, and live-updates module changes
        unsubProfile = onSnapshot(
          userRef,
          async (snap) => {
            if (!snap.exists() || snap.data()?.active === false) {
              clearProfileListener();
              setDeniedReason(`Access for ${email} has been revoked or paused by a Master Admin.`);
              await signOut(auth);
              setUser(null);
              setProfile(null);
              setIsMaster(false);
              setLoading(false);
              return;
            }

            const data = snap.data();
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
              modules: data.modules || {
                dashboard: true,
                customers: true,
                medicines: true,
                suppliers: false,
                purchaseOrders: false,
              },
            });
            setLoading(false);
          },
          async (err) => {
            clearProfileListener();
            setDeniedReason(err?.message || 'Access revoked or permission error.');
            await signOut(auth);
            setUser(null);
            setProfile(null);
            setIsMaster(false);
            setLoading(false);
          }
        );
      } catch (err) {
        setDeniedReason(err?.message || 'Unable to verify permissions.');
        await signOut(auth);
        setUser(null);
        setProfile(null);
        setIsMaster(false);
        setLoading(false);
      }
    });

    return () => {
      clearProfileListener();
      unsubAuth();
    };
  }, []);

  return { user, profile, isMaster, loading, deniedReason };
}
