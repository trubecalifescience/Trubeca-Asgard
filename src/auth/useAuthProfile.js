import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { DEFAULT_EMPLOYEE_PROFILE, isMasterEmail } from '../config/masters';

export function useAuthProfile() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deniedReason, setDeniedReason] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setDeniedReason('');

      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      const email = (firebaseUser.email || '').toLowerCase();
      const userRef = doc(db, 'users', firebaseUser.uid);

      try {
        const snap = await getDoc(userRef);

        if (isMasterEmail(email)) {
          const masterProfile = {
            email,
            name:
              firebaseUser.displayName ||
              (email === 'mohan.bansal@gmail.com' ? 'Mohan Bansal' : 'Shivesh Bansal'),
            role: 'master',
            active: true,
            companyScope: 'both',
            modules: {
              customers: true,
              rates: true,
              medicines: true,
              purchaseOrders: true,
              suppliers: true,
              trash: true,
            },
            canWrite: true,
            canDelete: true,
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, masterProfile, { merge: true });
          setUser(firebaseUser);
          setProfile(masterProfile);
          setLoading(false);
          return;
        }

        if (snap.exists()) {
          const data = snap.data();
          if (data.active === false) {
            await signOut(auth);
            setDeniedReason('Your account has been deactivated by Master Admin.');
            setUser(null);
            setProfile(null);
            setLoading(false);
            return;
          }
          setUser(firebaseUser);
          setProfile({ id: firebaseUser.uid, ...data });
          setLoading(false);
          return;
        }

        const inviteSnap = await getDoc(doc(db, 'invites', email));
        if (!inviteSnap.exists()) {
          await signOut(auth);
          setDeniedReason('Invite-only portal. Ask Mohan Bansal or Shivesh Bansal to invite your email.');
          setUser(null);
          setProfile(null);
          setLoading(false);
          return;
        }

        const invite = inviteSnap.data();
        const newEmployee = {
          ...DEFAULT_EMPLOYEE_PROFILE,
          email,
          name: invite.name || firebaseUser.displayName || email.split('@')[0],
          companyScope: invite.companyScope || 'trubeca',
          modules: {
            ...DEFAULT_EMPLOYEE_PROFILE.modules,
            ...(invite.modules || {}),
          },
          canWrite: invite.canWrite ?? true,
          canDelete: false,
          createdAt: serverTimestamp(),
        };

        await setDoc(userRef, newEmployee);
        setUser(firebaseUser);
        setProfile(newEmployee);
      } catch (err) {
        console.error('Auth profile load failed:', err);
        setDeniedReason('Unable to verify account permissions.');
        setUser(null);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const isMaster = profile?.role === 'master' || isMasterEmail(user?.email);

  return { user, profile, isMaster, loading, deniedReason };
}
