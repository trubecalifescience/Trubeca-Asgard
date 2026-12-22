import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { auth, isFirebaseConfigured } from './firebase';
import { getCompanyMeta } from './config/brand';
import LoginScreen from './components/LoginScreen';
import CompanyPicker from './components/CompanyPicker';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import PurchaseOrders from './components/PurchaseOrders';
import POFormModal from './components/POFormModal';
import ReceivePOModal from './components/ReceivePOModal';
import POViewModal from './components/POViewModal';
import MedicinesPage from './components/MedicinesPage';
import SuppliersPage from './components/SuppliersPage';
import TrashPage from './components/TrashPage';
import ConfirmModal from './components/ConfirmModal';
import { getDefaultState, hasSampleData, loadUserData, saveUserData } from './utils/storage';
import {
  exportAllToExcel,
  exportMedicinesToFile,
  exportPOsToCSV,
  importDataFromFile,
  importMedicinesListFile,
} from './utils/exportImport';
import { downloadPOPdf } from './utils/pdfGenerator';
import { getEffectivePOValue, getPaymentStatus, todayISO } from './utils/format';

export default function App() {
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [user, setUser] = useState(null); // { uid, email }
  const [loadingData, setLoadingData] = useState(false);
  const [syncStatus, setSyncStatus] = useState('local'); // cloud | saving | local
  const [workspace, setWorkspace] = useState(null); // null | trubeca | asgard | combined

  const [portalState, setPortalState] = useState(getDefaultState);
  const hydratedRef = useRef(false);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [poFormOpen, setPoFormOpen] = useState(false);
  const [editingPO, setEditingPO] = useState(null);
  const [receivingPO, setReceivingPO] = useState(null);
  const [viewingPO, setViewingPO] = useState(null);
  const [confirmState, setConfirmState] = useState({ open: false });
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Watch Firebase auth state
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setUser({ uid: fbUser.uid, email: fbUser.email || 'user' });
      } else {
        setUser(null);
        setWorkspace(null);
        hydratedRef.current = false;
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load private per-user data on login
  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoadingData(true);
    hydratedRef.current = false;
    loadUserData(user.uid).then(({ data, source }) => {
      if (!active) return;
      setPortalState(data);
      setSyncStatus(source);
      setLoadingData(false);
      hydratedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, [user]);

  // Auto-save changes to Firestore + localStorage cache
  useEffect(() => {
    if (!user || !hydratedRef.current) return;
    setSyncStatus(isFirebaseConfigured ? 'saving' : 'local');
    const timer = setTimeout(() => {
      saveUserData(user.uid, portalState)
        .then(() => setSyncStatus(isFirebaseConfigured ? 'cloud' : 'local'))
        .catch(() => setSyncStatus('local'));
    }, 350);
    return () => clearTimeout(timer);
  }, [portalState, user]);

  // Update browser tab title dynamically
  useEffect(() => {
    document.title = workspace
      ? getCompanyMeta(workspace).portalTitle
      : 'Trubeca™ & Asgard PO Portal';
  }, [workspace]);

  const { pos, suppliers, medicinesTrubeca, medicinesAsgard, trash } = portalState;

  const visiblePOs = useMemo(() => {
    if (workspace === 'combined') return pos;
    return pos.filter((p) => (p.company || 'trubeca') === workspace);
  }, [pos, workspace]);

  const visibleSuppliers = useMemo(() => {
    if (workspace === 'combined') return suppliers;
    return suppliers.filter((s) => !s.company || s.company === workspace);
  }, [suppliers, workspace]);

  const trashCount =
    (trash.pos?.length || 0) +
    (trash.suppliers?.length || 0) +
    (trash.medicinesTrubeca?.length || 0) +
    (trash.medicinesAsgard?.length || 0);

  const handleSignOut = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    } else {
      setUser(null);
      setWorkspace(null);
    }
  };

  // --- PO CRUD ---
  const handleSavePO = (savedPO) => {
    setPortalState((prev) => {
      const exists = prev.pos.some((p) => p.id === savedPO.id);
      return {
        ...prev,
        pos: exists ? prev.pos.map((p) => (p.id === savedPO.id ? savedPO : p)) : [savedPO, ...prev.pos],
      };
    });
    setPoFormOpen(false);
    setEditingPO(null);
    showToast(`Purchase Order ${savedPO.poNumber} saved.`);
  };

  const handleSaveReceipt = (updatedPO) => {
    setPortalState((prev) => ({
      ...prev,
      pos: prev.pos.map((p) => (p.id === updatedPO.id ? updatedPO : p)),
    }));
    if (viewingPO?.id === updatedPO.id) setViewingPO(updatedPO);
    setReceivingPO(null);
    showToast(`Receipt & payment updated for ${updatedPO.poNumber}.`);
  };

  const handleQuickStatus = (po, nextStatus) => {
    const apply = () => {
      const updated = {
        ...po,
        previousStatus: po.status,
        status: nextStatus,
        shippedDate: nextStatus === 'Shipped' ? po.shippedDate || todayISO() : po.shippedDate,
      };
      setPortalState((prev) => ({
        ...prev,
        pos: prev.pos.map((p) => (p.id === po.id ? updated : p)),
      }));
      if (viewingPO?.id === po.id) setViewingPO(updated);
      showToast(`${po.poNumber} marked as ${nextStatus}.`);
    };

    if (nextStatus === 'Cancelled') {
      setConfirmState({
        open: true,
        title: `Cancel ${po.poNumber}?`,
        message: 'You can restore this PO later using the Restore button.',
        confirmLabel: 'Yes, Cancel PO',
        confirmVariant: 'danger',
        onConfirm: () => {
          apply();
          setConfirmState({ open: false });
        },
      });
    } else {
      apply();
    }
  };

  // --- INDEPENDENT PER-FUNCTION REVERT HANDLERS ---
  const handleRevertShip = (po) => {
    setConfirmState({
      open: true,
      title: `Revert Shipping on ${po.poNumber}?`,
      message: 'This moves ONLY the status back from Shipped → Ordered and clears the shipped date. Notes, items, and payment are untouched.',
      confirmLabel: 'Unship PO',
      confirmVariant: 'warning',
      onConfirm: () => {
        const updated = { ...po, status: 'Ordered', shippedDate: '', previousStatus: '' };
        setPortalState((prev) => ({ ...prev, pos: prev.pos.map((p) => (p.id === po.id ? updated : p)) }));
        if (viewingPO?.id === po.id) setViewingPO(updated);
        setConfirmState({ open: false });
        showToast(`${po.poNumber} reverted to Ordered.`);
      },
    });
  };

  const handleRevertReceipt = (po) => {
    const fallbackStatus = po.shippedDate ? 'Shipped' : 'Ordered';
    setConfirmState({
      open: true,
      title: `Revert Receipt on ${po.poNumber}?`,
      message: `This moves the order back to ${fallbackStatus} and clears ONLY receipt, batch, expiry, and invoice fields. Your payment record stays untouched.`,
      confirmLabel: 'Revert Receipt Only',
      confirmVariant: 'warning',
      onConfirm: () => {
        const cleanedItems = (po.items || []).map((it) => ({
          ...it,
          receivedQuantity: null,
          actualRate: null,
          actualMrp: null,
          batchNumber: '',
          expiryDate: '',
        }));
        const updated = {
          ...po,
          status: fallbackStatus,
          receivedDate: '',
          invoiceNumber: '',
          invoiceDate: '',
          finalBillValue: null,
          items: cleanedItems,
        };
        setPortalState((prev) => ({ ...prev, pos: prev.pos.map((p) => (p.id === po.id ? updated : p)) }));
        if (receivingPO?.id === po.id) setReceivingPO(null);
        if (viewingPO?.id === po.id) setViewingPO(updated);
        setConfirmState({ open: false });
        showToast(`Receipt reverted for ${po.poNumber}. Payment kept untouched.`);
      },
    });
  };

  const handleRevertPayment = (po) => {
    setConfirmState({
      open: true,
      title: `Revert Payment on ${po.poNumber}?`,
      message: 'This resets ONLY payment amount, date, and status back to Unpaid (₹0 paid). Shipping and received quantities stay untouched.',
      confirmLabel: 'Revert Payment Only',
      confirmVariant: 'warning',
      onConfirm: () => {
        const updated = {
          ...po,
          amountPaid: 0,
          paymentDate: '',
          paymentStatus: getPaymentStatus(getEffectivePOValue(po), 0),
        };
        setPortalState((prev) => ({ ...prev, pos: prev.pos.map((p) => (p.id === po.id ? updated : p)) }));
        if (receivingPO?.id === po.id) setReceivingPO(null);
        if (viewingPO?.id === po.id) setViewingPO(updated);
        setConfirmState({ open: false });
        showToast(`Payment reverted to Unpaid for ${po.poNumber}.`);
      },
    });
  };

  const handleRevertCancel = (po) => {
    const restoreTo = po.previousStatus || (po.receivedDate ? 'Received' : po.shippedDate ? 'Shipped' : 'Ordered');
    const updated = { ...po, status: restoreTo, previousStatus: '' };
    setPortalState((prev) => ({ ...prev, pos: prev.pos.map((p) => (p.id === po.id ? updated : p)) }));
    if (viewingPO?.id === po.id) setViewingPO(updated);
    showToast(`${po.poNumber} restored to ${restoreTo}.`);
  };

  // Soft delete -> Recently Deleted
  const handleDeletePO = (po) => {
    setConfirmState({
      open: true,
      title: `Move ${po.poNumber} to Recently Deleted?`,
      message: 'You can restore this PO individually anytime from Recently Deleted.',
      confirmLabel: 'Delete PO',
      confirmVariant: 'danger',
      onConfirm: () => {
        setPortalState((prev) => ({
          ...prev,
          pos: prev.pos.filter((p) => p.id !== po.id),
          trash: { ...prev.trash, pos: [po, ...(prev.trash.pos || [])] },
        }));
        setConfirmState({ open: false });
        showToast(`${po.poNumber} moved to Recently Deleted.`);
      },
    });
  };

  const handleAddMedicine = (comp, med) => {
    const key = comp === 'asgard' ? 'medicinesAsgard' : 'medicinesTrubeca';
    setPortalState((prev) => ({ ...prev, [key]: [...prev[key], med] }));
    showToast(`${med.name} added.`);
  };

  const handleUpdateMedicine = (comp, med) => {
    const key = comp === 'asgard' ? 'medicinesAsgard' : 'medicinesTrubeca';
    setPortalState((prev) => ({
      ...prev,
      [key]: prev[key].map((m) => (m.id === med.id ? med : m)),
    }));
    showToast(`${med.name} updated.`);
  };

  const handleDeleteMedicine = (comp, med) => {
    const key = comp === 'asgard' ? 'medicinesAsgard' : 'medicinesTrubeca';
    setConfirmState({
      open: true,
      title: `Delete ${med.name}?`,
      message: 'This medicine will move to Recently Deleted where you can restore it individually.',
      confirmLabel: 'Delete Medicine',
      confirmVariant: 'danger',
      onConfirm: () => {
        setPortalState((prev) => ({
          ...prev,
          [key]: prev[key].filter((m) => m.id !== med.id),
          trash: { ...prev.trash, [key]: [med, ...(prev.trash[key] || [])] },
        }));
        setConfirmState({ open: false });
        showToast(`${med.name} moved to Recently Deleted.`);
      },
    });
  };

  const handleImportMedicinesList = async (comp, file) => {
    try {
      const list = await importMedicinesListFile(file);
      const key = comp === 'asgard' ? 'medicinesAsgard' : 'medicinesTrubeca';
      setPortalState((prev) => ({ ...prev, [key]: list }));
      showToast(`Imported ${list.length} medicines for ${comp === 'asgard' ? 'Asgard' : 'Trubeca™'}.`);
    } catch (err) {
      showToast(err.message || 'Failed to import medicine list.', 'error');
    }
  };

  const handleAddSupplier = (sup) => {
    setPortalState((prev) => ({ ...prev, suppliers: [...prev.suppliers, sup] }));
    showToast(`Supplier ${sup.name} added.`);
  };

  const handleUpdateSupplier = (sup) => {
    setPortalState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) => (s.id === sup.id ? sup : s)),
      pos: prev.pos.map((p) => (p.supplierId === sup.id ? { ...p, supplierName: sup.name } : p)),
    }));
    showToast(`Supplier ${sup.name} updated.`);
  };

  const handleDeleteSupplier = (sup) => {
    setConfirmState({
      open: true,
      title: `Delete ${sup.name}?`,
      message: 'This supplier will move to Recently Deleted where you can restore it individually.',
      confirmLabel: 'Delete Supplier',
      confirmVariant: 'danger',
      onConfirm: () => {
        setPortalState((prev) => ({
          ...prev,
          suppliers: prev.suppliers.filter((s) => s.id !== sup.id),
          trash: { ...prev.trash, suppliers: [sup, ...(prev.trash.suppliers || [])] },
        }));
        setConfirmState({ open: false });
        showToast(`Supplier ${sup.name} moved to Recently Deleted.`);
      },
    });
  };

  const handleClearSample = () => {
    setConfirmState({
      open: true,
      title: 'Clear sample data?',
      message: 'Removes only the 3 sample POs and 2 sample suppliers. Your real records and medicine catalogs stay safe.',
      confirmLabel: 'Clear Sample Data',
      confirmVariant: 'warning',
      onConfirm: () => {
        setPortalState((prev) => ({
          ...prev,
          pos: prev.pos.filter((p) => !p.isSample),
          suppliers: prev.suppliers.filter((s) => !s.isSample),
          sampleCleared: true,
        }));
        setConfirmState({ open: false });
        showToast('Sample data cleared.');
      },
    });
  };

  const handleImportAll = async (file) => {
    try {
      const defComp = workspace === 'asgard' ? 'asgard' : 'trubeca';
      const result = await importDataFromFile(file, portalState, defComp);
      setPortalState((prev) => ({
        ...prev,
        suppliers: result.importedSuppliers || prev.suppliers,
        medicinesTrubeca: result.importedMedicinesTrubeca || prev.medicinesTrubeca,
        medicinesAsgard: result.importedMedicinesAsgard || prev.medicinesAsgard,
        pos: result.importedPOs || prev.pos,
      }));
      showToast(`Imported: ${result.summary}`);
    } catch (err) {
      showToast(err.message || 'Import failed.', 'error');
    }
  };

  const handleDownloadPDF = (po) => {
    const sup = suppliers.find((s) => s.id === po.supplierId || s.name === po.supplierName);
    downloadPOPdf(po, sup);
  };

  // --- Screens ---
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-white">
        <Loader2 className="h-8 w-8 animate-spin text-brand-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLocalFallbackLogin={() => {
          setUser({ uid: 'local-offline', email: 'local@offline' });
        }}
      />
    );
  }

  if (loadingData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        <p className="text-sm font-medium">Loading your private cloud workspace...</p>
      </div>
    );
  }

  if (!workspace) {
    return (
      <CompanyPicker
        userEmail={user.email}
        pos={pos}
        medicinesTrubeca={medicinesTrubeca}
        medicinesAsgard={medicinesAsgard}
        onSelect={(ws) => {
          setWorkspace(ws);
          setActiveTab('dashboard');
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <>
      <Layout
        workspace={workspace}
        userEmail={user.email}
        syncStatus={syncStatus}
        trashCount={trashCount}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onSwitchWorkspace={() => setWorkspace(null)}
        onSignOut={handleSignOut}
        hasSample={hasSampleData(pos, suppliers)}
        onClearSample={handleClearSample}
        onExportExcel={() => {
          exportAllToExcel({
            pos: visiblePOs,
            medicinesTrubeca,
            medicinesAsgard,
            suppliers: visibleSuppliers,
            workspaceName: getCompanyMeta(workspace).name,
          });
          showToast('Exported Excel backup (.xlsx).');
        }}
        onExportCSV={() => {
          exportPOsToCSV(visiblePOs);
          showToast('Exported purchase orders (.csv).');
        }}
        onImportFile={handleImportAll}
      >
        {activeTab === 'dashboard' && (
          <Dashboard
            workspace={workspace}
            pos={visiblePOs}
            suppliers={visibleSuppliers}
            onViewPO={(po) => setViewingPO(po)}
            onNavigateOrders={() => setActiveTab('orders')}
          />
        )}

        {activeTab === 'orders' && (
          <PurchaseOrders
            workspace={workspace}
            pos={visiblePOs}
            suppliers={visibleSuppliers}
            onNewPO={() => {
              setEditingPO(null);
              setPoFormOpen(true);
            }}
            onEditPO={(po) => {
              setEditingPO(po);
              setPoFormOpen(true);
            }}
            onViewPO={(po) => setViewingPO(po)}
            onReceivePO={(po) => setReceivingPO(po)}
            onQuickStatus={handleQuickStatus}
            onRevertShip={handleRevertShip}
            onRevertReceipt={handleRevertReceipt}
            onRevertPayment={handleRevertPayment}
            onRevertCancel={handleRevertCancel}
            onDeletePO={handleDeletePO}
            onDownloadPDF={handleDownloadPDF}
            onExportCSV={() => {
              exportPOsToCSV(visiblePOs);
              showToast('Exported purchase orders (.csv).');
            }}
          />
        )}

        {activeTab === 'medicines' && (
          <MedicinesPage
            workspace={workspace}
            medicinesTrubeca={medicinesTrubeca}
            medicinesAsgard={medicinesAsgard}
            onAddMedicine={handleAddMedicine}
            onUpdateMedicine={handleUpdateMedicine}
            onDeleteMedicine={handleDeleteMedicine}
            onExportMedicines={(comp, fmt) => {
              const list = comp === 'asgard' ? medicinesAsgard : medicinesTrubeca;
              exportMedicinesToFile(list, comp === 'asgard' ? 'Asgard' : 'Trubeca', fmt);
              showToast(`Exported ${comp} medicines (.${fmt}).`);
            }}
            onImportMedicinesList={handleImportMedicinesList}
          />
        )}

        {activeTab === 'suppliers' && (
          <SuppliersPage
            workspace={workspace}
            suppliers={visibleSuppliers}
            pos={visiblePOs}
            onAddSupplier={handleAddSupplier}
            onUpdateSupplier={handleUpdateSupplier}
            onDeleteSupplier={handleDeleteSupplier}
          />
        )}

        {activeTab === 'trash' && (
          <TrashPage
            trash={trash}
            onRestorePO={(po) => {
              setPortalState((prev) => ({
                ...prev,
                pos: [po, ...prev.pos],
                trash: { ...prev.trash, pos: prev.trash.pos.filter((p) => p.id !== po.id) },
              }));
              showToast(`Restored ${po.poNumber}.`);
            }}
            onDeletePOPermanent={(po) => {
              setPortalState((prev) => ({
                ...prev,
                trash: { ...prev.trash, pos: prev.trash.pos.filter((p) => p.id !== po.id) },
              }));
              showToast(`${po.poNumber} permanently deleted.`);
            }}
            onRestoreSupplier={(s) => {
              setPortalState((prev) => ({
                ...prev,
                suppliers: [...prev.suppliers, s],
                trash: { ...prev.trash, suppliers: prev.trash.suppliers.filter((x) => x.id !== s.id) },
              }));
              showToast(`Restored supplier ${s.name}.`);
            }}
            onDeleteSupplierPermanent={(s) => {
              setPortalState((prev) => ({
                ...prev,
                trash: { ...prev.trash, suppliers: prev.trash.suppliers.filter((x) => x.id !== s.id) },
              }));
              showToast(`Supplier permanently deleted.`);
            }}
            onRestoreMedicine={(comp, m) => {
              const key = comp === 'asgard' ? 'medicinesAsgard' : 'medicinesTrubeca';
              setPortalState((prev) => ({
                ...prev,
                [key]: [...prev[key], m],
                trash: { ...prev.trash, [key]: prev.trash[key].filter((x) => x.id !== m.id) },
              }));
              showToast(`Restored ${m.name}.`);
            }}
            onDeleteMedicinePermanent={(comp, m) => {
              const key = comp === 'asgard' ? 'medicinesAsgard' : 'medicinesTrubeca';
              setPortalState((prev) => ({
                ...prev,
                trash: { ...prev.trash, [key]: prev.trash[key].filter((x) => x.id !== m.id) },
              }));
              showToast(`Medicine permanently deleted.`);
            }}
          />
        )}
      </Layout>

      {poFormOpen && (
        <POFormModal
          workspace={workspace}
          existingPO={editingPO}
          existingPOs={pos}
          medicinesTrubeca={medicinesTrubeca}
          medicinesAsgard={medicinesAsgard}
          suppliers={suppliers}
          onSave={handleSavePO}
          onClose={() => {
            setPoFormOpen(false);
            setEditingPO(null);
          }}
        />
      )}

      {receivingPO && (
        <ReceivePOModal
          po={receivingPO}
          onSave={handleSaveReceipt}
          onRevertReceipt={handleRevertReceipt}
          onRevertPayment={handleRevertPayment}
          onClose={() => setReceivingPO(null)}
        />
      )}

      {viewingPO && (
        <POViewModal
          po={viewingPO}
          supplier={suppliers.find((s) => s.id === viewingPO.supplierId || s.name === viewingPO.supplierName)}
          onClose={() => setViewingPO(null)}
          onDownloadPDF={handleDownloadPDF}
          onReceive={(po) => {
            setViewingPO(null);
            setReceivingPO(po);
          }}
          onRevertShip={handleRevertShip}
          onRevertReceipt={handleRevertReceipt}
          onRevertPayment={handleRevertPayment}
          onRevertCancel={handleRevertCancel}
        />
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        confirmVariant={confirmState.confirmVariant}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
      />

      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl">
          {toast.type === 'error' ? (
            <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-tealbrand-500 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
}
