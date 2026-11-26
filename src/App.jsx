import React, { useState, useEffect, useRef, Component } from 'react';
import {
  LayoutDashboard,
  Plus,
  Send,
  Users,
  Settings,
  Search,
  Download,
  Upload,
  Trash2,
  Lock,
  Unlock,
  Check,
  CheckCircle2,
  X,
  Eye,
  Pencil,
  Clock,
  AlertTriangle,
  Camera,
  Truck,
  Shield,
  Bike,
  Car,
  Building2,
  FileText,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowUpDown,
  Image as ImageIcon,
  Phone,
  CreditCard,
  RefreshCw,
  Menu,
  Database,
  MessageSquare
} from 'lucide-react';
import YardChatbot from './components/YardChatbot.jsx';
import DashboardVisualizations from './components/DashboardVisualizations.jsx';
import { exportJournalCSV, exportJournalPDF } from './utils/reportExport.js';
import yardOperationsHero from './assets/images/yard_operations_hero_1795669797040.jpg';
import vehicleIntakeInspect from './assets/images/vehicle_intake_inspect_1795669797766.jpg';
import yardFileDispatch from './assets/images/yard_file_dispatch_1795669797958.jpg';
import seizerVaultRegistry from './assets/images/seizer_vault_registry_1795669798456.jpg';
import vaultBackupArchive from './assets/images/vault_backup_archive_1795669877134.jpg';
import {
  COMPANY_LOGO,
  CAR_IMG,
  LORRY_IMG,
  BIKE_IMG,
  THREE_WHEELER_IMG,
  BRANCHES_LIST,
  INITIAL_SEIZERS,
  INITIAL_RECORDS,
  normalizeRecord,
  getPendingSubOptionsCount,
  getOrderExpiryInfo
} from './data/initialData.js';
import {
  readLocalStorageJSON,
  loadCollection,
  persistCollection,
  idbClear,
  compressImageFile
} from './storage.js';

const LS_KEYS = {
  records: 'wgYard_final_red_v35',
  seizers: 'wg_persistent_seizers_vault_v35',
  yardFiles: 'wgYardFiles_final_red_v35'
};

const IDB_KEYS = {
  records: 'records_v35',
  seizers: 'seizers_v35',
  yardFiles: 'yardFiles_v35'
};

const DEFAULT_FORM_DATA = {
  contractNo: '',
  clientName: '',
  vehicleNo: '',
  serialNo: '',
  seizerName: '',
  seizerID: '',
  seizedDate: '',
  actionType: 'Seized',
  chargeType: 'Seizing Charge',
  handOverBy: '',
  handOverDate: '',
  vehicleCondition: '',
  releaseType: '',
  vehicleType: 'Motorcycle',
  orderPrintDate: '',
  orderIssuedDate: '',
  seizerSpecialApprove: false,
  seizerPaymentReleaseDate: '',
  reprocessRequest: 'Pending',
  hNumber: '',
  yardLocation: 'Kurunegala Yard',
  recoveryOfficer: '',
  handOverBranch: '',
  orderCancelDate: '',
  informToSeizer: false,
  yardDate: '',
  specialTerminationCase: false,
  chargeAmount: '',
  seizerFee: '',
  isSold: 'No',
  soldAmount: '',
  currentBalance: '',
  clientPaid: 'No',
  seizerPaymentStatus: 'Pending',
  docsMTA6: false,
  docsID: false,
  docsHForm: false,
  docsLetter: false,
  docsInventory: false
};

const DOC_OPTIONS = [
  ['docsMTA6', 'MTA6'],
  ['docsID', 'ID Copy'],
  ['docsHForm', 'HFORM'],
  ['docsLetter', 'Client Hand Over Letter'],
  ['docsInventory', 'Inventory']
];

const parseDocsList = (docsString = '') => {
  const parts = String(docsString)
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  return new Set(parts);
};

const formatCurrency = (val) => {
  const num = parseFloat(String(val || '0').replace(/,/g, ''));
  return isNaN(num) ? '0' : num.toLocaleString();
};

// --- Error Boundary ---
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('Application Runtime Error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-center">
          <div className="bg-white p-8 rounded-2xl shadow-lg max-w-md w-full border border-slate-200">
            <div className="w-12 h-12 bg-rose-50 text-rose-700 rounded-xl flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-2">System Notice</h2>
            <p className="text-sm text-slate-600 mb-3">
              The application encountered an unexpected error. Your saved journal data has not been cleared.
            </p>
            <pre className="mb-5 max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-100 p-3 text-left text-xs text-rose-700 font-mono">
              {this.state.error?.message || 'Unknown application error'}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 bg-[#8B151B] text-white font-semibold rounded-xl hover:bg-[#700f14] transition-colors text-sm"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MainApp() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fileInputRef = useRef(null);
  const backupInputRef = useRef(null);
  const passbookInputRef = useRef(null);
  const photoInputRef = useRef(null);
  const editPassbookInputRef = useRef(null);
  const editPhotoInputRef = useRef(null);
  const exportMenuRef = useRef(null);

  const isHydratedRef = useRef(false);

  // Toast Notification System (replaces browser alert())
  const [toasts, setToasts] = useState([]);
  const showToast = (message, type = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4200);
  };

  // In-App Confirm / Password Modal (replaces window.confirm / window.prompt)
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmPassword, setConfirmPassword] = useState('');

  // Image Lightbox Preview Modal (for viewing Seizer Photos & Passbooks)
  const [previewImage, setPreviewImage] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (event) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  // Safe Initial Synchronous State from localStorage
  const [data, setData] = useState(() => {
    const saved = readLocalStorageJSON(LS_KEYS.records);
    if (Array.isArray(saved) && saved.length > 0) {
      return saved.map(normalizeRecord).filter(Boolean);
    }
    return INITIAL_RECORDS.map(normalizeRecord).filter(Boolean);
  });

  const [seizers, setSeizers] = useState(() => {
    const saved = readLocalStorageJSON(LS_KEYS.seizers);
    if (Array.isArray(saved) && saved.length > 0) {
      return saved.filter(Boolean);
    }
    return INITIAL_SEIZERS;
  });

  const [yardFiles, setYardFiles] = useState(() => {
    const saved = readLocalStorageJSON(LS_KEYS.yardFiles);
    if (Array.isArray(saved)) {
      return saved.filter(Boolean);
    }
    return [];
  });

  // Hydrate from IndexedDB on mount (recovers large photos & data even if localStorage quota was exceeded)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [idbRecords, idbSeizers, idbYardFiles] = await Promise.all([
          loadCollection(IDB_KEYS.records, LS_KEYS.records, null),
          loadCollection(IDB_KEYS.seizers, LS_KEYS.seizers, null),
          loadCollection(IDB_KEYS.yardFiles, LS_KEYS.yardFiles, null)
        ]);
        if (!active) return;

        if (Array.isArray(idbRecords) && idbRecords.length > 0) {
          setData(idbRecords.map(normalizeRecord).filter(Boolean));
        }
        if (Array.isArray(idbSeizers) && idbSeizers.length > 0) {
          setSeizers(idbSeizers.filter(Boolean));
        }
        if (Array.isArray(idbYardFiles)) {
          setYardFiles(idbYardFiles.filter(Boolean));
        }
      } finally {
        if (active) {
          isHydratedRef.current = true;
        }
      }
    })();
    return () => { active = false; };
  }, []);

  // Auto-persist after initial hydration
  useEffect(() => {
    if (!isHydratedRef.current) return;
    persistCollection(IDB_KEYS.records, LS_KEYS.records, data);
  }, [data]);

  useEffect(() => {
    if (!isHydratedRef.current) return;
    persistCollection(IDB_KEYS.seizers, LS_KEYS.seizers, seizers);
  }, [seizers]);

  useEffect(() => {
    if (!isHydratedRef.current) return;
    persistCollection(IDB_KEYS.yardFiles, LS_KEYS.yardFiles, yardFiles);
  }, [yardFiles]);

  // Modal & Filter States
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [editingSeizer, setEditingSeizer] = useState(null);

  const [filterTab, setFilterTab] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');
  const [searchTerm, setSearchTerm] = useState('');
  const [seizerSearch, setSeizerSearch] = useState('');

  const [isAdmin, setIsAdmin] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [loginCreds, setLoginCreds] = useState({ user: '', pass: '' });

  const [wizardStep, setWizardStep] = useState(1);
  const [formData, setFormData] = useState(DEFAULT_FORM_DATA);

  const [newSeizer, setNewSeizer] = useState({
    name: '', nic: '', phone: '', accountNo: '', passbookImg: '', photo: ''
  });
  const [uploadingField, setUploadingField] = useState(null);

  const [yardDispatch, setYardDispatch] = useState({
    contractNo: '', vehicleNo: '', toWhom: '', epfNo: '', sentDate: '', sentMTA6: false, sentIDCopy: false, sentInventory: false, sentClientLetter: false, sentHFORM: false
  });

  // --- Handlers ---
  const handleLogin = (e) => {
    e.preventDefault();
    if (loginCreds.user.trim() === 'Admin' && loginCreds.pass === '901001') {
      setIsAdmin(true);
      setShowLogin(false);
      setLoginCreds({ user: '', pass: '' });
      showToast('Admin mode unlocked.', 'success');
    } else {
      showToast('Invalid Admin credentials.', 'error');
    }
  };

  const handleActionTypeChange = (type) => {
    if (type === 'Handover') {
      setFormData(prev => ({
        ...prev,
        actionType: 'Handover',
        chargeType: 'Transport Charge',
        handOverBy: prev.handOverBy || 'Client',
        seizerName: prev.seizerName || (seizers[0]?.name || 'Mr. K.A.P Indika'),
        seizerID: prev.seizerID || (seizers[0]?.nic || '781032786v')
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        actionType: 'Seized',
        chargeType: 'Seizing Charge',
        handOverBy: prev.handOverBy || ''
      }));
    }
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const next = { ...prev, [name]: type === 'checkbox' ? checked : value };
      if (name === 'seizedDate' || name === 'handOverBy') {
        const hasSeizureOrHandover = Boolean(next.seizedDate || (next.handOverBy && next.handOverBy !== 'N/A'));
        if (!hasSeizureOrHandover) {
          next.yardLocation = '0';
        } else if (
          !prev.seizedDate &&
          (!prev.handOverBy || prev.handOverBy === 'N/A') &&
          (!next.yardLocation || next.yardLocation === '0')
        ) {
          next.yardLocation = 'Kurunegala Yard';
        }
      }
      return next;
    });
  };

  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditingRecord(prev => {
      if (!prev) return prev;
      const next = { ...prev, [name]: type === 'checkbox' ? checked : value };
      if (name === 'seizedDate' || name === 'handOverBy') {
        const hasSeizureOrHandover = Boolean(next.seizedDate || (next.handOverBy && next.handOverBy !== 'N/A'));
        if (!hasSeizureOrHandover) {
          next.yardLocation = '0';
        } else if (!next.yardLocation || next.yardLocation === '0') {
          next.yardLocation = 'Kurunegala Yard';
        }
      }
      if (name === 'orderCancelDate') {
        if (value) next.status = 'CANCELED';
      }
      return next;
    });
  };

  const handleEditSeizerSelect = (name) => {
    const matched = seizers.find(s => s.name === name);
    setEditingRecord(prev => prev ? ({
      ...prev,
      seizerName: name,
      seizerID: matched ? matched.nic : prev.seizerID
    }) : prev);
  };

  const handleEditDocToggle = (docLabel, checked) => {
    setEditingRecord(prev => {
      if (!prev) return prev;
      const currentSet = parseDocsList(prev.docs);
      if (checked) currentSet.add(docLabel);
      else currentSet.delete(docLabel);
      return { ...prev, docs: Array.from(currentSet).join(', ') };
    });
  };

  const handleSeizerSelect = (name) => {
    const matched = seizers.find(s => s.name === name);
    setFormData(prev => ({
      ...prev,
      seizerName: name,
      seizerID: matched ? matched.nic : ''
    }));
  };

  // Compressed Base64 upload so photos & passbook images always persist reliably
  const handleFileUploadAsBase64 = async (e, field, isEditing = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, WebP).', 'error');
      e.target.value = '';
      return;
    }

    const uploadKey = `${isEditing ? 'edit_' : ''}${field}`;
    setUploadingField(uploadKey);

    try {
      const compressedDataUrl = await compressImageFile(file, 960, 0.82);
      if (isEditing) {
        setEditingSeizer(prev => prev ? ({ ...prev, [field]: compressedDataUrl }) : prev);
      } else {
        setNewSeizer(prev => ({ ...prev, [field]: compressedDataUrl }));
      }
      showToast(`${field === 'passbookImg' ? 'Passbook image' : 'Seizer photo'} ready to save.`, 'info');
    } catch {
      showToast('Could not process the selected image. Please try another photo.', 'error');
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const submitNewSeizer = async (e) => {
    e.preventDefault();
    if (uploadingField) {
      showToast('Please wait a moment for the image to finish preparing.', 'info');
      return;
    }
    const cleanName = newSeizer.name.trim();
    const cleanNic = newSeizer.nic.trim();
    const cleanAccount = newSeizer.accountNo.trim();
    const cleanPhone = newSeizer.phone.trim();

    if (!cleanName || !cleanNic || !cleanAccount) {
      showToast('Please enter Seizer Name, NIC, and Bank Account Number.', 'error');
      return;
    }

    const added = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      nic: cleanNic,
      phone: cleanPhone,
      accountNo: cleanAccount,
      passbookImg: newSeizer.passbookImg || '',
      photo: newSeizer.photo || ''
    };

    const nextSeizers = [added, ...(Array.isArray(seizers) ? seizers : [])];
    setSeizers(nextSeizers);
    const result = await persistCollection(IDB_KEYS.seizers, LS_KEYS.seizers, nextSeizers);

    setNewSeizer({ name: '', nic: '', phone: '', accountNo: '', passbookImg: '', photo: '' });
    if (passbookInputRef.current) passbookInputRef.current.value = '';
    if (photoInputRef.current) photoInputRef.current.value = '';

    if (result.saved) {
      showToast(`Registered ${cleanName} in Seizer Vault permanently.`, 'success');
    } else {
      showToast('Registered in memory, but browser storage is blocked.', 'error');
    }
  };

  const saveUpdatedSeizer = async (e) => {
    e.preventDefault();
    if (!editingSeizer) return;
    if (uploadingField) {
      showToast('Please wait a moment for the image to finish preparing.', 'info');
      return;
    }
    const cleanName = String(editingSeizer.name || '').trim();
    const cleanNic = String(editingSeizer.nic || '').trim();
    const cleanAccount = String(editingSeizer.accountNo || '').trim();
    if (!cleanName || !cleanNic || !cleanAccount) {
      showToast('Seizer Name, NIC, and Account Number are required.', 'error');
      return;
    }

    const updatedSeizer = {
      ...editingSeizer,
      name: cleanName,
      nic: cleanNic,
      phone: String(editingSeizer.phone || '').trim(),
      accountNo: cleanAccount
    };

    const nextSeizers = seizers.map(s => (s.id === updatedSeizer.id ? updatedSeizer : s));
    setSeizers(nextSeizers);
    const result = await persistCollection(IDB_KEYS.seizers, LS_KEYS.seizers, nextSeizers);

    setEditingSeizer(null);
    if (result.saved) {
      showToast(`Saved updated documents and photos for ${cleanName}.`, 'success');
    } else {
      showToast('Updated in session, but browser storage failed.', 'error');
    }
  };

  const requestDeleteSeizer = (seizer) => {
    setConfirmModal({
      title: 'Delete Seizer',
      message: `Remove ${seizer.name} (${seizer.nic}) from the Seizer Vault? Existing journal entries will keep their historical text.`,
      requirePassword: false,
      confirmLabel: 'Delete Seizer',
      danger: true,
      onConfirm: async () => {
        const nextSeizers = seizers.filter(s => s.id !== seizer.id);
        setSeizers(nextSeizers);
        await persistCollection(IDB_KEYS.seizers, LS_KEYS.seizers, nextSeizers);
        setConfirmModal(null);
        showToast(`${seizer.name} removed from Seizer Vault.`, 'success');
      }
    });
  };

  const submitForm = async () => {
    if (!formData.contractNo.trim() || !formData.vehicleNo.trim() || !formData.clientName.trim() || !formData.serialNo.trim()) {
      showToast('Contract No, Vehicle No, Client Name, and Serial No are required.', 'error');
      return;
    }

    if (formData.actionType === 'Seized' && (!formData.seizerName || !formData.seizedDate)) {
      showToast('Seizer Name and Seized Date are required for Seized vehicles.', 'error');
      return;
    }

    if (formData.actionType === 'Handover' && !formData.handOverDate) {
      showToast('Hand Over Date is required for Handover vehicles.', 'error');
      return;
    }

    const expiryInfo = getOrderExpiryInfo(formData.orderPrintDate, null, formData.orderCancelDate);

    const newEntry = normalizeRecord({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      contractNo: String(formData.contractNo).trim().toUpperCase(),
      clientName: formData.clientName.trim(),
      vehicleNo: String(formData.vehicleNo).trim().toUpperCase(),
      serialNo: formData.serialNo.trim(),
      seizerName: formData.seizerName || '',
      seizerID: formData.seizerID || '',
      seizedDate: formData.seizedDate || '',
      actionType: formData.actionType || 'Seized',
      chargeType: formData.chargeType || (formData.actionType === 'Handover' ? 'Transport Charge' : 'Seizing Charge'),
      handOverBy: formData.handOverBy || '',
      handOverDate: formData.actionType === 'Handover' ? formData.handOverDate : '',
      vehicleCondition: formData.actionType === 'Handover' ? (formData.vehicleCondition || '') : '',
      releaseType: formData.releaseType || '',
      vehicleType: formData.vehicleType || 'Motorcycle',
      status: expiryInfo.status,
      orderPrintDate: formData.orderPrintDate || '',
      orderIssuedDate: formData.orderIssuedDate || '',
      seizerSpecialApprove: Boolean(formData.seizerSpecialApprove),
      seizerPaymentReleaseDate: formData.seizerPaymentReleaseDate || '',
      reprocessRequest: formData.reprocessRequest || 'Pending',
      hNumber: formData.hNumber || '',
      yardLocation: (!formData.seizedDate && (!formData.handOverBy || formData.handOverBy === 'N/A')) ? '0' : (formData.yardLocation || 'Kurunegala Yard'),
      recoveryOfficer: formData.recoveryOfficer || '',
      handOverBranch: formData.handOverBranch || '',
      orderCancelDate: formData.orderCancelDate || '',
      informToSeizer: Boolean(formData.informToSeizer),
      yardDate: formData.yardDate || '',
      specialTerminationCase: Boolean(formData.specialTerminationCase),
      chargeAmount: formData.chargeAmount || '0',
      seizerFee: formData.seizerFee || '0',
      isSold: 'No',
      soldAmount: '0',
      currentBalance: '0',
      clientPaid: formData.clientPaid || 'No',
      seizerPaymentStatus: formData.seizerPaymentStatus || 'Pending',
      docs: [
        formData.docsMTA6 ? 'MTA6' : '',
        formData.docsID ? 'ID Copy' : '',
        formData.docsHForm ? 'HFORM' : '',
        formData.docsLetter ? 'Client Hand Over Letter' : '',
        formData.docsInventory ? 'Inventory' : ''
      ].filter(Boolean).join(', ')
    });

    const nextData = [newEntry, ...(Array.isArray(data) ? data : [])];
    setData(nextData);
    await persistCollection(IDB_KEYS.records, LS_KEYS.records, nextData);

    setFormData(DEFAULT_FORM_DATA);
    setWizardStep(1);
    setActiveTab('dashboard');
    showToast(`Saved entry ${newEntry.contractNo} (${newEntry.vehicleNo}).`, 'success');
  };

  const saveUpdatedRecord = async () => {
    if (!editingRecord) return;
    const expiryInfo = getOrderExpiryInfo(
      editingRecord.orderPrintDate,
      editingRecord.status,
      editingRecord.orderCancelDate
    );
    const updated = normalizeRecord({
      ...editingRecord,
      contractNo: String(editingRecord.contractNo || '').trim().toUpperCase(),
      vehicleNo: String(editingRecord.vehicleNo || '').trim().toUpperCase(),
      status: editingRecord.status === 'CANCELED' || editingRecord.orderCancelDate ? 'CANCELED' : expiryInfo.status
    });

    const nextData = data.map(item => (item.id === updated.id ? updated : item));
    setData(nextData);
    await persistCollection(IDB_KEYS.records, LS_KEYS.records, nextData);

    if (selectedRecord && selectedRecord.id === updated.id) {
      setSelectedRecord(updated);
    }
    setEditingRecord(null);
    showToast(`Changes saved for contract ${updated.contractNo}.`, 'success');
  };

  const deleteRecord = async (record) => {
    const nextData = data.filter(d => d?.id !== record?.id);
    setData(nextData);
    await persistCollection(IDB_KEYS.records, LS_KEYS.records, nextData);
    if (selectedRecord?.id === record?.id) setSelectedRecord(null);
    showToast(`Deleted record ${record.contractNo}.`, 'info');
  };

  const submitYardDispatch = async (e) => {
    e.preventDefault();
    if (!yardDispatch.contractNo.trim() || !yardDispatch.vehicleNo.trim() || !yardDispatch.toWhom.trim() || !yardDispatch.epfNo.trim()) {
      showToast('Please fill all required dispatch fields.', 'error');
      return;
    }
    const newDispatch = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      contractNo: String(yardDispatch.contractNo).trim().toUpperCase(),
      vehicleNo: String(yardDispatch.vehicleNo).trim().toUpperCase(),
      toWhom: yardDispatch.toWhom.trim(),
      epfNo: yardDispatch.epfNo.trim(),
      sentDate: yardDispatch.sentDate,
      docs: [
        yardDispatch.sentMTA6 ? 'MTA6' : '',
        yardDispatch.sentIDCopy ? 'ID Copy' : '',
        yardDispatch.sentInventory ? 'Inventory' : '',
        yardDispatch.sentClientLetter ? 'Client Hand Over Letter' : '',
        yardDispatch.sentHFORM ? 'HFORM' : ''
      ].filter(Boolean).join(', ')
    };

    const nextYardFiles = [newDispatch, ...(Array.isArray(yardFiles) ? yardFiles : [])];
    setYardFiles(nextYardFiles);
    await persistCollection(IDB_KEYS.yardFiles, LS_KEYS.yardFiles, nextYardFiles);

    setYardDispatch({
      contractNo: '', vehicleNo: '', toWhom: '', epfNo: '', sentDate: '', sentMTA6: false, sentIDCopy: false, sentInventory: false, sentClientLetter: false, sentHFORM: false
    });
    showToast(`Yard dispatch recorded for ${newDispatch.contractNo}.`, 'success');
  };

  const getActiveFilterSummary = () => {
    const parts = [];
    if (filterTab && filterTab !== 'all') parts.push(`Tab: ${filterTab}`);
    if (vehicleFilter && vehicleFilter !== 'all') parts.push(`Category: ${vehicleFilter}`);
    if (searchTerm && searchTerm.trim()) parts.push(`Search: "${searchTerm.trim()}"`);
    if (sortBy && sortBy !== 'default') parts.push(`Sort: ${sortBy}`);
    return parts.length > 0 ? parts.join(' · ') : 'All Records';
  };

  const handleExportCSV = (scope = 'current') => {
    const targetRecords = scope === 'all' ? safeData : filteredData;
    const scopeLabel = scope === 'all' ? 'Full_Journal' : 'Current_View';
    setExportMenuOpen(false);

    if (!targetRecords || targetRecords.length === 0) {
      showToast('No records available to export in the current view.', 'error');
      return;
    }

    const result = exportJournalCSV(targetRecords, { scopeLabel });
    if (result.ok) {
      showToast(`Exported ${result.count} record(s) to CSV.`, 'success');
    }
  };

  const handleExportPDF = (scope = 'current') => {
    const targetRecords = scope === 'all' ? safeData : filteredData;
    const isFilteredView = filteredData.length !== safeData.length;
    const scopeLabel = scope === 'all' || !isFilteredView ? 'Full_Journal' : 'Filtered_View';
    const filterSummary = scope === 'all' ? 'All Records' : getActiveFilterSummary();
    setExportMenuOpen(false);

    if (!targetRecords || targetRecords.length === 0) {
      showToast('No records available to export in the current view.', 'error');
      return;
    }

    try {
      const result = exportJournalPDF(targetRecords, {
        scopeLabel: scopeLabel.replace('_', ' '),
        filterSummary
      });
      if (result.ok) {
        showToast(`Downloaded PDF report with ${result.count} record(s).`, 'success');
      }
    } catch (err) {
      console.error('PDF export error:', err);
      showToast('Failed to generate PDF report.', 'error');
    }
  };

  const exportFullBackup = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      records: data,
      seizers,
      yardFiles
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `WG_Yard_Full_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Full JSON backup downloaded (includes all seizers & photos).', 'success');
  };

  const handleBackupRestore = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (!parsed || (!Array.isArray(parsed.records) && !Array.isArray(parsed.seizers))) {
          showToast('Invalid backup JSON format.', 'error');
          return;
        }
        if (Array.isArray(parsed.records)) {
          const nextRecords = parsed.records.map(normalizeRecord).filter(Boolean);
          setData(nextRecords);
          await persistCollection(IDB_KEYS.records, LS_KEYS.records, nextRecords);
        }
        if (Array.isArray(parsed.seizers)) {
          const nextSeizers = parsed.seizers.filter(Boolean);
          setSeizers(nextSeizers);
          await persistCollection(IDB_KEYS.seizers, LS_KEYS.seizers, nextSeizers);
        }
        if (Array.isArray(parsed.yardFiles)) {
          const nextFiles = parsed.yardFiles.filter(Boolean);
          setYardFiles(nextFiles);
          await persistCollection(IDB_KEYS.yardFiles, LS_KEYS.yardFiles, nextFiles);
        }
        showToast('Backup restored and saved permanently.', 'success');
      } catch {
        showToast('Failed to parse backup JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // VLOOKUP Column C (CONTRACT_NO), Column N (CAPITAL_OUTSTANDING), Column S (YARD)
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const text = evt.target.result;
        const lines = text.split(/\r\n|\n/);
        const vlookupMap = {};
        const yardUpdateMap = {};

        lines.forEach((line) => {
          if (!line || !line.trim()) return;
          const cols = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(s => s.replace(/(^"|"$)/g, '').trim());
          const contractNo = cols[2];
          const outstandingVal = cols[13];
          const yardColVal = cols[18];

          if (contractNo && String(contractNo).toUpperCase() !== 'CONTRACT_NO' && outstandingVal !== undefined && outstandingVal !== '') {
            const parsedNum = parseFloat(String(outstandingVal).replace(/,/g, ''));
            if (!isNaN(parsedNum)) {
              vlookupMap[String(contractNo).trim().toUpperCase()] = parsedNum;
            }
          }

          if (contractNo && yardColVal && yardColVal.trim() !== '' && yardColVal.toLowerCase() !== 'nat' && yardColVal.toLowerCase() !== 'nan') {
            yardUpdateMap[String(contractNo).trim().toUpperCase()] = yardColVal.trim();
          }
        });

        let updatedCount = 0;
        const safe = Array.isArray(data) ? data.filter(Boolean) : [];
        const nextData = safe.map(item => {
          const key = String(item.contractNo || '').trim().toUpperCase();
          let hasChange = false;
          const updatedItem = { ...item };

          if (vlookupMap[key] !== undefined) {
            updatedItem.chargeAmount = vlookupMap[key].toString();
            hasChange = true;
          }
          if (yardUpdateMap[key] !== undefined && yardUpdateMap[key] !== '') {
            updatedItem.yardLocation = yardUpdateMap[key];
            hasChange = true;
          }

          if (hasChange) updatedCount++;
          return updatedItem;
        });

        setData(nextData);
        await persistCollection(IDB_KEYS.records, LS_KEYS.records, nextData);
        showToast(`VLOOKUP complete: updated ${updatedCount} contract(s).`, 'success');
      } catch {
        showToast('Error parsing CSV file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const requestResetRecordsOnly = () => {
    setConfirmModal({
      title: 'Reset Journal Records Only',
      message: 'This resets journal entries and yard dispatches to default seed data. All registered Seizers, bank details, and photos are preserved.',
      requirePassword: false,
      confirmLabel: 'Reset Records',
      danger: false,
      onConfirm: async () => {
        const nextRecords = INITIAL_RECORDS.map(normalizeRecord).filter(Boolean);
        setData(nextRecords);
        setYardFiles([]);
        await persistCollection(IDB_KEYS.records, LS_KEYS.records, nextRecords);
        await persistCollection(IDB_KEYS.yardFiles, LS_KEYS.yardFiles, []);
        setConfirmModal(null);
        showToast('Journal records reset. Seizers Vault preserved.', 'success');
      }
    });
  };

  const requestHardFactoryReset = () => {
    setConfirmPassword('');
    setConfirmModal({
      title: 'Admin Hard Factory Reset',
      message: 'Danger: This permanently erases all journal records, yard dispatches, and all registered seizer bank accounts and photos.',
      requirePassword: true,
      confirmLabel: 'Execute Hard Reset',
      danger: true,
      onConfirm: async (enteredPass) => {
        if (enteredPass !== '901001') {
          showToast('Incorrect admin password. Action aborted.', 'error');
          return;
        }
        try { localStorage.clear(); } catch {}
        await idbClear();
        const nextRecords = INITIAL_RECORDS.map(normalizeRecord).filter(Boolean);
        setData(nextRecords);
        setSeizers(INITIAL_SEIZERS);
        setYardFiles([]);
        await persistCollection(IDB_KEYS.records, LS_KEYS.records, nextRecords);
        await persistCollection(IDB_KEYS.seizers, LS_KEYS.seizers, INITIAL_SEIZERS);
        await persistCollection(IDB_KEYS.yardFiles, LS_KEYS.yardFiles, []);
        setConfirmModal(null);
        showToast('Hard factory reset complete.', 'info');
      }
    });
  };

  // Safe collections
  const safeData = Array.isArray(data) ? data.filter(Boolean) : [];
  const safeSeizers = Array.isArray(seizers) ? seizers.filter(Boolean) : INITIAL_SEIZERS;
  const safeYardFiles = Array.isArray(yardFiles) ? yardFiles.filter(Boolean) : [];

  // Metrics
  const activeOrdersCount = safeData.filter(d => getOrderExpiryInfo(d.orderPrintDate, d.status, d.orderCancelDate).status === 'ACTIVE').length;
  const expiredOrdersCount = safeData.filter(d => getOrderExpiryInfo(d.orderPrintDate, d.status, d.orderCancelDate).status === 'EXPIRED').length;
  const expiringSoonCount = safeData.filter(d => getOrderExpiryInfo(d.orderPrintDate, d.status, d.orderCancelDate).isExpiringSoon).length;
  const kurunegalaCount = safeData.filter(d => d.yardLocation === 'Kurunegala Yard').length;
  const homagamaCount = safeData.filter(d => d.yardLocation === 'Homagama Yard').length;
  const offsiteCount = safeData.filter(d => d.yardLocation === 'Offsite').length;
  const pendingSubOptionsCount = safeData.filter(d => getPendingSubOptionsCount(d) > 0).length;
  const subOptionsCompletePct = safeData.length > 0 ? Math.round(((safeData.length - pendingSubOptionsCount) / safeData.length) * 100) : 0;
  const totalPaymentSum = safeData.reduce((acc, curr) => acc + (parseFloat(String(curr.chargeAmount || 0).replace(/,/g, '')) || 0), 0);
  const specialTerminationCount = safeData.filter(d => Boolean(d.specialTerminationCase)).length;

  const motorcycleCount = safeData.filter(d => d?.vehicleType === 'Motorcycle').length;
  const threeWheelerCount = safeData.filter(d => d?.vehicleType === 'Three-wheeler').length;
  const carCount = safeData.filter(d => d?.vehicleType === 'Car').length;
  const lorryCount = safeData.filter(d => d?.vehicleType === 'Lorry').length;
  const totalVehicles = safeData.length || 1;

  const transportChargesCount = safeData.filter(d => d.chargeType === 'Transport Charge').length;
  const seizingChargesCount = safeData.filter(d => d.chargeType === 'Seizing Charge').length;

  // Filtered & Sorted Records
  const filteredData = safeData
    .filter(item => {
      if (!item) return false;
      const expiry = getOrderExpiryInfo(item.orderPrintDate, item.status, item.orderCancelDate);

      if (filterTab === 'active' && expiry.status !== 'ACTIVE') return false;
      if (filterTab === 'expiring' && !expiry.isExpiringSoon) return false;
      if (filterTab === 'pending' && getPendingSubOptionsCount(item) === 0) return false;
      if (filterTab === 'kurunegala' && item.yardLocation !== 'Kurunegala Yard') return false;
      if (filterTab === 'homagama' && item.yardLocation !== 'Homagama Yard') return false;
      if (filterTab === 'offsite' && item.yardLocation !== 'Offsite') return false;
      if (filterTab === 'handover' && item.actionType !== 'Handover') return false;
      if (filterTab === 'special' && !item.specialTerminationCase) return false;

      if (vehicleFilter !== 'all' && item.vehicleType !== vehicleFilter) return false;

      const term = String(searchTerm || '').trim().toLowerCase();
      if (!term) return true;
      return (
        String(item.contractNo || '').toLowerCase().includes(term) ||
        String(item.vehicleNo || '').toLowerCase().includes(term) ||
        String(item.clientName || '').toLowerCase().includes(term) ||
        String(item.seizerName || '').toLowerCase().includes(term) ||
        String(item.hNumber || '').toLowerCase().includes(term) ||
        String(item.handOverBranch || '').toLowerCase().includes(term) ||
        String(item.recoveryOfficer || '').toLowerCase().includes(term)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'payment_desc') {
        const numA = parseFloat(String(a.chargeAmount || '0').replace(/,/g, '')) || 0;
        const numB = parseFloat(String(b.chargeAmount || '0').replace(/,/g, '')) || 0;
        return numB - numA;
      }
      if (sortBy === 'contract_asc') {
        return String(a.contractNo || '').localeCompare(String(b.contractNo || ''));
      }
      return 0;
    });

  const filteredSeizers = safeSeizers.filter(s => {
    const q = seizerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(s.name || '').toLowerCase().includes(q) ||
      String(s.nic || '').toLowerCase().includes(q) ||
      String(s.accountNo || '').toLowerCase().includes(q) ||
      String(s.phone || '').toLowerCase().includes(q)
    );
  });

  const yardSummary = {
    totalRecords: safeData.length,
    activeOrdersCount,
    expiredOrdersCount,
    expiringSoonCount,
    kurunegalaCount,
    homagamaCount,
    offsiteCount,
    pendingSubOptionsCount,
    subOptionsCompletePct,
    totalPaymentSumRs: totalPaymentSum,
    specialTerminationCount,
    seizerCount: safeSeizers.length,
    categories: {
      Motorcycle: motorcycleCount,
      ThreeWheeler: threeWheelerCount,
      Car: carCount,
      Lorry: lorryCount
    },
    seizers: safeSeizers.slice(0, 12).map(s => ({
      name: s.name,
      nic: s.nic,
      phone: s.phone,
      hasPassbook: Boolean(s.passbookImg),
      hasPhoto: Boolean(s.photo)
    })),
    sampleRecords: filteredData.slice(0, 20).map(r => ({
      contractNo: r.contractNo,
      vehicleNo: r.vehicleNo,
      clientName: r.clientName,
      vehicleType: r.vehicleType,
      actionType: r.actionType,
      chargeType: r.chargeType,
      status: getOrderExpiryInfo(r.orderPrintDate, r.status, r.orderCancelDate).status,
      yardLocation: r.yardLocation,
      handOverBranch: r.handOverBranch,
      hNumber: r.hNumber,
      recoveryOfficer: r.recoveryOfficer,
      chargeAmount: r.chargeAmount,
      pendingAuditFields: getPendingSubOptionsCount(r),
      specialTerminationCase: Boolean(r.specialTerminationCase)
    }))
  };

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'new', label: 'New Entry', icon: Plus },
    { key: 'yardfiles', label: 'Send to Yard', icon: Send },
    { key: 'seizers', label: 'Seizer Register', icon: Users },
    ...(isAdmin ? [{ key: 'settings', label: 'Settings & Backup', icon: Settings }] : [])
  ];

  const activeNavTitle = {
    dashboard: 'Operations Overview',
    new: 'New Vehicle Entry',
    yardfiles: 'Yard File Dispatch',
    seizers: 'Seizer Register Vault',
    settings: 'System Settings & Backup'
  }[activeTab] || 'Operations Overview';

  const vehicleCategories = [
    { key: 'Motorcycle', label: 'Motorcycles', count: motorcycleCount, img: BIKE_IMG, fallbackIcon: Bike, barColor: 'bg-sky-600', textColor: 'text-sky-700', ringColor: 'ring-sky-500/30 border-sky-300 bg-sky-50/50' },
    { key: 'Three-wheeler', label: 'Three-Wheelers', count: threeWheelerCount, img: THREE_WHEELER_IMG, fallbackIcon: Truck, barColor: 'bg-amber-600', textColor: 'text-amber-700', ringColor: 'ring-amber-500/30 border-amber-300 bg-amber-50/50' },
    { key: 'Car', label: 'Cars & Vans', count: carCount, img: CAR_IMG, fallbackIcon: Car, barColor: 'bg-emerald-600', textColor: 'text-emerald-700', ringColor: 'ring-emerald-500/30 border-emerald-300 bg-emerald-50/50' },
    { key: 'Lorry', label: 'Lorries', count: lorryCount, img: LORRY_IMG, fallbackIcon: Truck, barColor: 'bg-slate-700', textColor: 'text-slate-700', ringColor: 'ring-slate-500/30 border-slate-400 bg-slate-50' }
  ];

  return (
    <div className="min-h-screen flex bg-[#f8fafc] text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation — Corporate Dark Crimson */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 w-64 bg-[#781216] text-white flex flex-col justify-between z-40 border-r border-[#5f0c10] transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand Lockup */}
          <div className="h-20 px-5 flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-sm">
                <img
                  src={COMPANY_LOGO}
                  alt="WG Commercial Credit Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-lg"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              </div>
              <div className="min-w-0">
                <div className="font-bold tracking-tight text-sm text-white truncate">WG Yard Journal</div>
                <div className="text-[11px] text-rose-200/80 font-medium truncate">Commercial Credit</div>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="p-3 space-y-1 mt-3">
            {navItems.map(item => {
              const IconComp = item.icon;
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-[#781216] shadow-sm'
                      : 'text-rose-100/85 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <IconComp className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Storage Summary & Admin Toggle */}
        <div className="p-4 space-y-3 border-t border-white/10">
          <div className="px-3 py-2.5 rounded-xl bg-black/15 text-xs text-rose-100/85 flex items-center justify-between">
            <span className="flex items-center gap-2 font-medium">
              <Database className="w-3.5 h-3.5 text-rose-200" />
              Vault Records
            </span>
            <span className="font-mono tabular-nums font-semibold text-white">
              {safeData.length} · {safeSeizers.length}S
            </span>
          </div>

          {isAdmin ? (
            <div className="bg-white/10 p-3 rounded-xl border border-white/15">
              <div className="flex items-center gap-2 text-xs font-semibold text-white mb-2">
                <Unlock className="w-3.5 h-3.5 text-emerald-300" />
                Admin Mode Active
              </div>
              <button
                onClick={() => {
                  setIsAdmin(false);
                  if (activeTab === 'settings') setActiveTab('dashboard');
                  showToast('Logged out of Admin mode.', 'info');
                }}
                className="w-full py-2 text-xs font-semibold bg-[#991b1b] hover:bg-[#b91c1c] rounded-lg transition-colors"
              >
                Logout
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowLogin(true)}
              className="w-full py-2.5 text-xs font-semibold text-white bg-white/15 hover:bg-white hover:text-[#781216] rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              Admin Login
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb + Search + Primary Actions */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-400 hidden sm:inline whitespace-nowrap">WG Yard</span>
              <ChevronRight className="w-4 h-4 text-slate-300 hidden sm:inline shrink-0" />
              <h1 className="font-bold text-slate-900 truncate whitespace-nowrap">{activeNavTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab === 'dashboard' && (
              <div className="relative hidden md:block w-72 lg:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search contract, vehicle, client, officer..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-8 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#8B151B] transition-colors"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" className="hidden" />
            <button
              onClick={() => fileInputRef.current?.click()}
              title="VLOOKUP Update Outstanding from CSV Column C & N"
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 bg-white text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              VLOOKUP CSV
            </button>
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setExportMenuOpen(prev => !prev)}
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#8B151B]" />
                <span>Export Report</span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${exportMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
                >
                  {filteredData.length !== safeData.length ? (
                    <>
                      <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400 tabular-nums">
                        Current View ({filteredData.length} records)
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportPDF('current')}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#8B151B] flex items-center justify-between transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-[#8B151B]" />
                          Export Current as PDF
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">.pdf</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleExportCSV('current')}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#8B151B] flex items-center justify-between transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Download className="w-3.5 h-3.5 text-emerald-600" />
                          Export Current as CSV
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">.csv</span>
                      </button>
                      <div className="my-1 border-t border-slate-100" />
                      <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400 tabular-nums">
                        Full Ledger ({safeData.length} records)
                      </div>
                    </>
                  ) : (
                    <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400 tabular-nums">
                      Yard Journal ({safeData.length} records)
                    </div>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExportPDF('all')}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#8B151B] flex items-center justify-between transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-[#8B151B]" />
                      {filteredData.length !== safeData.length ? 'Export Full Ledger as PDF' : 'Export as PDF Report'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">.pdf</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleExportCSV('all')}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#8B151B] flex items-center justify-between transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download className="w-3.5 h-3.5 text-emerald-600" />
                      {filteredData.length !== safeData.length ? 'Export Full Ledger as CSV' : 'Export as CSV File'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">.csv</span>
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Yard Assistant
            </button>
            {activeTab !== 'new' && (
              <button
                onClick={() => {
                  setWizardStep(1);
                  setActiveTab('new');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#8B151B] text-white rounded-xl text-xs font-semibold hover:bg-[#700f14] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                New Entry
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <div className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">

          {/* DASHBOARD VIEW */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Executive Operations Hero Card with Main Illustration */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 p-6 lg:p-7 flex flex-col justify-between gap-5">
                  <div>
                    <div className="text-xs font-semibold text-[#8B151B] tracking-wide mb-1.5 tabular-nums">
                      Commercial Credit · {BRANCHES_LIST.length} Branches · 14-Day Order Window
                    </div>
                    <h2 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-slate-900">
                      Yard Recovery &amp; Fleet Ledger
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
                      Track 14-day seizing orders, yard occupancy across Kurunegala, Homagama, and branch offices, pending audit completions, and fee allocations in real time.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 tabular-nums">
                      <span><strong className="text-slate-900 font-mono">{safeData.length}</strong> total entries</span>
                      <span aria-hidden="true">·</span>
                      <span><strong className="text-emerald-700 font-mono">{activeOrdersCount}</strong> active orders</span>
                      <span aria-hidden="true">·</span>
                      <span><strong className="text-amber-700 font-mono">{pendingSubOptionsCount}</strong> pending audits</span>
                      <span aria-hidden="true">·</span>
                      <span><strong className="text-slate-900 font-mono">{safeSeizers.length}</strong> registered seizers</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setWizardStep(1);
                          setActiveTab('new');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#8B151B] hover:bg-[#700f14] text-white rounded-xl text-xs font-semibold transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        New Vehicle Entry
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('yardfiles')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition-colors"
                      >
                        <Send className="w-3.5 h-3.5 text-[#8B151B]" />
                        Send to Yard
                      </button>
                      <button
                        type="button"
                        onClick={() => setChatOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Yard Assistant
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-slate-50 flex items-center justify-center overflow-hidden min-h-[210px] lg:min-h-[240px]">
                  <img
                    src={yardOperationsHero}
                    alt="Yard recovery facility and fleet operations illustration"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = 'flex';
                      }
                    }}
                  />
                  <div className="hidden flex-col items-center justify-center p-6 text-slate-400">
                    <Truck className="w-12 h-12 text-[#8B151B]/50 mb-2" />
                    <span className="text-xs font-semibold">Yard Operations Overview</span>
                  </div>
                </div>
              </div>

              {/* Mobile Search Bar */}
              <div className="relative md:hidden">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search contract, vehicle, client..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#8B151B]"
                />
              </div>

              {/* Special Termination Alert Banner */}
              {specialTerminationCount > 0 && (
                <div className="bg-rose-50/90 border border-rose-200 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-rose-900">Special Termination Letter Case Active</h2>
                      <p className="text-xs text-rose-700">
                        {specialTerminationCount} record(s) flagged to inform Mr. Athula or Mr. Indika.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setFilterTab('special');
                      setSearchTerm('');
                    }}
                    className="px-4 py-2 bg-rose-700 text-white rounded-xl text-xs font-semibold hover:bg-rose-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Filter Cases
                  </button>
                </div>
              )}

              {/* 4-Column Executive KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setFilterTab(filterTab === 'active' ? 'all' : 'active')}
                  className={`text-left bg-white p-5 rounded-2xl border transition-colors ${
                    filterTab === 'active' ? 'border-emerald-400 ring-2 ring-emerald-500/15' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-500">Order Status (14-Day)</span>
                    <Clock className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-3xl font-extrabold text-slate-900 font-mono">{activeOrdersCount}</span>
                    <span className="text-xs font-semibold text-emerald-700">Active</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-lg font-bold text-rose-600 font-mono">{expiredOrdersCount}</span>
                    <span className="text-xs font-medium text-slate-500">Expired</span>
                  </div>
                  <div className="mt-2.5 text-xs text-slate-500 flex items-center gap-1.5">
                    {expiringSoonCount > 0 ? (
                      <span className="text-amber-700 font-semibold">{expiringSoonCount} expiring within 3 days</span>
                    ) : (
                      <span>Click to filter active orders</span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterTab(filterTab === 'kurunegala' ? 'all' : 'kurunegala')}
                  className={`text-left bg-white p-5 rounded-2xl border transition-colors ${
                    filterTab === 'kurunegala' || filterTab === 'homagama'
                      ? 'border-[#8B151B] ring-2 ring-[#8B151B]/10'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-500">Yard Occupancy</span>
                    <Building2 className="w-4 h-4 text-[#8B151B]" />
                  </div>
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-3xl font-extrabold text-slate-900 font-mono">{kurunegalaCount + homagamaCount}</span>
                    <span className="text-xs font-semibold text-[#8B151B]">In Yard</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-lg font-bold text-sky-700 font-mono">{offsiteCount}</span>
                    <span className="text-xs font-medium text-slate-500">Offsite</span>
                  </div>
                  <div className="mt-2.5 text-xs text-slate-500 tabular-nums">
                    Kurunegala: <span className="font-semibold text-slate-700">{kurunegalaCount}</span> · Homagama: <span className="font-semibold text-slate-700">{homagamaCount}</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFilterTab(filterTab === 'pending' ? 'all' : 'pending')}
                  className={`text-left bg-white p-5 rounded-2xl border transition-colors ${
                    filterTab === 'pending' ? 'border-amber-400 ring-2 ring-amber-500/15' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-500">Sub-Options Audit</span>
                    <FileText className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-3xl font-extrabold text-amber-700 font-mono">{pendingSubOptionsCount}</span>
                    <span className="text-xs font-semibold text-slate-600">Pending Updates</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-xs font-semibold text-emerald-700 font-mono">{subOptionsCompletePct}% Complete</span>
                  </div>
                  <div className="mt-2.5 text-xs text-slate-500">
                    Missing H-No, Yard Date, or Officer
                  </div>
                </button>

                <div className="bg-white p-5 rounded-2xl border border-slate-200">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-500">Total Fee Value</span>
                    <CreditCard className="w-4 h-4 text-[#8B151B]" />
                  </div>
                  <div className="text-2xl lg:text-3xl font-extrabold text-[#8B151B] font-mono tabular-nums truncate">
                    Rs. {totalPaymentSum.toLocaleString()}
                  </div>
                  <div className="mt-2.5 text-xs text-slate-500 tabular-nums">
                    {seizingChargesCount} Seizing · {transportChargesCount} Transport
                  </div>
                </div>
              </div>

              {/* Dashboard Visual Analytics */}
              <DashboardVisualizations
                records={safeData}
                filterTab={filterTab}
                onSelectFilter={setFilterTab}
              />

              {/* Fleet Category Mix with Vehicle Photography */}
              <div className="bg-white p-5 lg:p-6 rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Fleet Category Mix</h2>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {safeData.length} total vehicles · Click a category card to filter the ledger below
                    </p>
                  </div>
                  {vehicleFilter !== 'all' && (
                    <button
                      onClick={() => setVehicleFilter('all')}
                      className="text-xs font-semibold text-[#8B151B] hover:underline flex items-center gap-1"
                    >
                      Clear ({vehicleFilter}) <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {vehicleCategories.map(cat => {
                    const pct = Math.round((cat.count / totalVehicles) * 100);
                    const isSelected = vehicleFilter === cat.key;
                    const FallbackIcon = cat.fallbackIcon;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setVehicleFilter(isSelected ? 'all' : cat.key)}
                        className={`text-left p-4 rounded-xl border transition-all ${
                          isSelected
                            ? `${cat.ringColor} ring-2`
                            : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-14 h-11 rounded-lg bg-white border border-slate-200/70 p-1 flex items-center justify-center overflow-hidden">
                            <img
                              src={cat.img}
                              alt={cat.label}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                if (e.currentTarget.nextSibling) {
                                  e.currentTarget.nextSibling.style.display = 'block';
                                }
                              }}
                            />
                            <FallbackIcon className={`w-5 h-5 hidden ${cat.textColor}`} />
                          </div>
                          <span className={`text-xs font-bold font-mono tabular-nums ${cat.textColor}`}>{pct}%</span>
                        </div>
                        <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">{cat.count}</div>
                        <div className="text-xs text-slate-600 font-semibold mt-0.5 truncate">{cat.label}</div>
                        <div className="w-full bg-slate-200/80 h-1.5 rounded-full mt-3 overflow-hidden">
                          <div className={`${cat.barColor} h-full rounded-full`} style={{ width: `${pct}%` }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Bar + Sort Control */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
                  {[
                    { key: 'all', label: 'All', count: safeData.length },
                    { key: 'active', label: 'Active', count: activeOrdersCount },
                    { key: 'expiring', label: 'Expiring <=3d', count: expiringSoonCount },
                    { key: 'pending', label: 'Pending Audit', count: pendingSubOptionsCount },
                    { key: 'kurunegala', label: 'Kurunegala', count: kurunegalaCount },
                    { key: 'homagama', label: 'Homagama', count: homagamaCount },
                    { key: 'offsite', label: 'Offsite', count: offsiteCount },
                    { key: 'handover', label: 'Handover', count: safeData.filter(d => d.actionType === 'Handover').length }
                  ].map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setFilterTab(tab.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                        filterTab === tab.key
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">{tab.count}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort ledger records"
                    className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#8B151B]"
                  >
                    <option value="default">Sort: Latest / Default</option>
                    <option value="payment_desc">Sort: Payment (High–Low)</option>
                    <option value="contract_asc">Sort: Contract No (A–Z)</option>
                  </select>
                </div>
              </div>

              {/* Master Vehicle Ledger */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Master Vehicle Ledger</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Select any row to inspect full details or edit sub-options
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-xs text-slate-500 font-medium tabular-nums">
                      Showing <strong className="text-slate-900 font-mono">{filteredData.length}</strong> of{' '}
                      <span className="font-mono">{safeData.length}</span> entries
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportPDF('current')}
                        disabled={filteredData.length === 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#8B151B] text-white rounded-lg text-xs font-semibold hover:bg-[#700f14] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Export PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportCSV('current')}
                        disabled={filteredData.length === 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-slate-200 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-700" />
                        Export CSV
                      </button>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs whitespace-nowrap">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Contract No</th>
                        <th className="px-4 py-3">Vehicle No</th>
                        <th className="px-4 py-3">Client Name</th>
                        <th className="px-4 py-3">Seizer</th>
                        <th className="px-4 py-3">Charge Type</th>
                        <th className="px-4 py-3">Order Status</th>
                        <th className="px-4 py-3">Audit</th>
                        <th className="px-4 py-3">Yard Location</th>
                        <th className="px-4 py-3 text-right">Payment (Rs.)</th>
                        <th className="px-4 py-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredData.map(row => {
                        const pendingCount = getPendingSubOptionsCount(row);
                        const expiry = getOrderExpiryInfo(row?.orderPrintDate, row?.status, row?.orderCancelDate);
                        return (
                          <tr
                            key={row?.id}
                            onClick={() => setSelectedRecord(row)}
                            className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                          >
                            <td className="px-4 py-3 font-mono font-semibold text-[#8B151B]">
                              {String(row?.contractNo || '')}
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                              {String(row?.vehicleNo || '')}
                            </td>
                            <td className="px-4 py-3 text-slate-700 font-medium max-w-[200px] truncate">
                              {String(row?.clientName || '')}
                            </td>
                            <td className="px-4 py-3 text-slate-600 max-w-[160px] truncate">
                              {String(row?.seizerName || '-')}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`font-medium ${
                                row?.chargeType === 'Transport Charge' ? 'text-sky-700' : 'text-slate-700'
                              }`}>
                                {row?.chargeType || 'Seizing Charge'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {expiry.status === 'ACTIVE' ? (
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    ACTIVE
                                  </span>
                                ) : expiry.status === 'CANCELED' ? (
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-500">
                                    <X className="w-3.5 h-3.5 shrink-0" />
                                    CANCELED
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    EXPIRED
                                  </span>
                                )}
                                {expiry.status === 'ACTIVE' && row.orderPrintDate && (
                                  <span className={`font-mono text-[11px] ${expiry.isExpiringSoon ? 'text-amber-700 font-bold' : 'text-slate-400'}`}>
                                    · {expiry.daysLeft}d left
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {pendingCount > 0 ? (
                                <span className="text-amber-700 font-semibold font-mono tabular-nums inline-flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  {pendingCount} Pending
                                </span>
                              ) : (
                                <span className="text-emerald-700 font-semibold inline-flex items-center gap-1.5">
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                  Complete
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-slate-600">
                              {row?.yardLocation === 'Offsite'
                                ? `Offsite (${row?.handOverBranch || 'Branch'})`
                                : row?.yardLocation === '0'
                                  ? 'Not In Yard'
                                  : String(row?.yardLocation || '')}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(row?.chargeAmount)}
                            </td>
                            <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => setSelectedRecord(row)}
                                  className="p-1.5 text-slate-500 hover:text-[#8B151B] hover:bg-rose-50 rounded-lg transition-colors"
                                  title="View Full Details"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setEditingRecord({ ...row })}
                                  className="p-1.5 text-slate-500 hover:text-[#8B151B] hover:bg-rose-50 rounded-lg transition-colors"
                                  title="Edit Record & Sub-Options"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                {isAdmin && (
                                  <button
                                    onClick={() => deleteRecord(row)}
                                    className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                                    title="Delete Entry"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {filteredData.length === 0 && (
                    <div className="py-12 px-6 text-center">
                      <p className="text-sm font-semibold text-slate-700 mb-1">No matching vehicle entries</p>
                      <p className="text-xs text-slate-500 mb-4">Adjust your active filters or search query to see records.</p>
                      <button
                        onClick={() => {
                          setFilterTab('all');
                          setVehicleFilter('all');
                          setSearchTerm('');
                        }}
                        className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition-colors"
                      >
                        Reset All Filters
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* NEW ENTRY TAB */}
          {activeTab === 'new' && (
            <div className="max-w-4xl mx-auto space-y-5">
              {/* Section Illustration Header */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
                <div className="md:col-span-8 p-6 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-[#8B151B] mb-1">Vehicle Recovery Intake</div>
                    <h2 className="text-xl font-bold text-slate-900">New Vehicle Journal Entry</h2>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      Fields marked with (*) are required to log a seized vehicle or client handover. Sub-options can be filled now or audited later from the Dashboard.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        wizardStep === 1 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      1. Main Fields
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        wizardStep === 2 ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      2. Sub-Options
                    </button>
                  </div>
                </div>
                <div className="md:col-span-4 bg-slate-50 flex items-center justify-center overflow-hidden min-h-[160px]">
                  <img
                    src={vehicleIntakeInspect}
                    alt="Vehicle intake and checklist inspection illustration"
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-48 object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = 'flex';
                      }
                    }}
                  />
                  <div className="hidden flex-col items-center justify-center p-6 text-slate-400">
                    <FileText className="w-10 h-10 text-[#8B151B]/50 mb-1.5" />
                    <span className="text-xs font-semibold">Vehicle Intake</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 lg:p-8 border border-slate-200">

              {wizardStep === 1 && (
                <div className="space-y-5">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-2">
                      Vehicle Entry Method *
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleActionTypeChange('Seized')}
                        className={`p-3 rounded-xl border text-sm font-bold transition-colors ${
                          formData.actionType === 'Seized'
                            ? 'bg-[#8B151B] text-white border-[#8B151B]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Seized Vehicle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleActionTypeChange('Handover')}
                        className={`p-3 rounded-xl border text-sm font-bold transition-colors ${
                          formData.actionType === 'Handover'
                            ? 'bg-[#8B151B] text-white border-[#8B151B]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Client Handover
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Contract No *</label>
                      <input type="text" name="contractNo" value={formData.contractNo} onChange={handleFormChange} placeholder="e.g. WGFBA055203" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl uppercase font-mono font-semibold text-sm focus:outline-none focus:border-[#8B151B]" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle No *</label>
                      <input type="text" name="vehicleNo" value={formData.vehicleNo} onChange={handleFormChange} placeholder="e.g. SP-BJK-1182" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl uppercase font-mono font-semibold text-sm focus:outline-none focus:border-[#8B151B]" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Client Name *</label>
                      <input type="text" name="clientName" value={formData.clientName} onChange={handleFormChange} placeholder="Full Name" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm focus:outline-none focus:border-[#8B151B]" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Serial No (Seizing Order) *</label>
                      <input type="text" name="serialNo" value={formData.serialNo} onChange={handleFormChange} placeholder="e.g. S866797" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm focus:outline-none focus:border-[#8B151B]" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Charge Type *</label>
                      <select name="chargeType" value={formData.chargeType} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-semibold text-sm text-[#8B151B]">
                        <option value="Transport Charge">Transport Charge (Handover Vehicles)</option>
                        <option value="Seizing Charge">Seizing Charge (Seized Vehicles)</option>
                        <option value="Transport / Seizing">Transport / Seizing</option>
                      </select>
                    </div>

                    {formData.actionType === 'Seized' ? (
                      <>
                        <div>
                          <label className="text-xs font-semibold text-slate-600 block mb-1">Seizer Name *</label>
                          <select name="seizerName" value={formData.seizerName} onChange={(e) => handleSeizerSelect(e.target.value)} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium">
                            <option value="">Select Registered Seizer</option>
                            {safeSeizers.map(s => <option key={s.id} value={s.name}>{s.name} ({s.nic})</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-600 block mb-1">Seizer ID (NIC) *</label>
                          <input type="text" name="seizerID" value={formData.seizerID} readOnly className="w-full bg-slate-100 border border-slate-200 p-2.5 rounded-xl font-mono text-sm text-slate-600" />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-600 block mb-1">Seized Date *</label>
                          <input type="date" name="seizedDate" value={formData.seizedDate} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium" />
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <label className="text-xs font-semibold text-slate-600 block mb-1">Transported By Seizer</label>
                          <select name="seizerName" value={formData.seizerName || (safeSeizers[0]?.name || '')} onChange={(e) => handleSeizerSelect(e.target.value)} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium">
                            {safeSeizers.map(s => <option key={s.id} value={s.name}>{s.name} ({s.nic})</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle Status</label>
                          <select name="vehicleCondition" value={formData.vehicleCondition} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium">
                            <option value="">Select Condition</option>
                            <option value="Running Condition">Running Condition</option>
                            <option value="Towing Condition">Towing Condition</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-600 block mb-1">Hand Over Date *</label>
                          <input type="date" name="handOverDate" value={formData.handOverDate} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium" />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Hand Over By / Received From</label>
                      <select name="handOverBy" value={formData.handOverBy} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium">
                        <option value="">N/A / Not Yet Handed Over</option>
                        <option value="Client">Client</option>
                        <option value="3rd Party">3rd Party</option>
                        <option value="Guarantor">Guarantor</option>
                        <option value="Other Party">Other Party</option>
                        <option value="Other">Other (Legacy)</option>
                        <option value="Police">Police</option>
                        <option value="Court">Court</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Release Type (Optional)</label>
                      <select name="releaseType" value={formData.releaseType} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium">
                        <option value="">-- None --</option>
                        <option value="Mortgage Release">Mortgage Release</option>
                        <option value="Garage Release">Garage Release</option>
                        <option value="Court Release">Court Release</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle Category *</label>
                      <select name="vehicleType" value={formData.vehicleType} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium">
                        <option>Motorcycle</option>
                        <option>Three-wheeler</option>
                        <option>Car</option>
                        <option>Lorry</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-200">
                    <button type="button" onClick={submitForm} className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl transition-colors text-sm">
                      Save Entry Now
                    </button>
                    <button type="button" onClick={() => setWizardStep(2)} className="flex-1 py-3 bg-[#8B151B] hover:bg-[#700f14] text-white font-semibold rounded-xl transition-colors text-sm inline-flex items-center justify-center gap-1.5">
                      Continue to Sub-Options <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {wizardStep === 2 && (
                <div className="space-y-5">
                  <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl text-xs text-amber-800 font-medium">
                    Sub-Options are optional right now. You can leave them blank and update them anytime from the Dashboard.
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Order Print / Reprint Date</label>
                      <input type="date" name="orderPrintDate" value={formData.orderPrintDate} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Order Issued Date</label>
                      <input type="date" name="orderIssuedDate" value={formData.orderIssuedDate} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Seizer Payment Release Date</label>
                      <input type="date" name="seizerPaymentReleaseDate" value={formData.seizerPaymentReleaseDate} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Reprocess Request</label>
                      <select name="reprocessRequest" value={formData.reprocessRequest} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium">
                        <option value="Pending">Pending</option>
                        <option value="Done">Done</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">H Number</label>
                      <input type="text" name="hNumber" value={formData.hNumber} onChange={handleFormChange} placeholder="e.g. H-1199" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Yard Location</label>
                      <select
                        name="yardLocation"
                        value={(!formData.seizedDate && (!formData.handOverBy || formData.handOverBy === 'N/A')) ? '0' : formData.yardLocation}
                        onChange={handleFormChange}
                        disabled={!formData.seizedDate && (!formData.handOverBy || formData.handOverBy === 'N/A')}
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium disabled:opacity-60"
                      >
                        <option value="0">0 - Not Seized / Not Handed Over</option>
                        <option value="Kurunegala Yard">Kurunegala Yard</option>
                        <option value="Homagama Yard">Homagama Yard</option>
                        <option value="Offsite">Offsite</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Recovery Officer</label>
                      <input type="text" name="recoveryOfficer" value={formData.recoveryOfficer} onChange={handleFormChange} placeholder="Officer Name" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Hand Over Branch</label>
                      <input list="branches-list-options" name="handOverBranch" value={formData.handOverBranch} onChange={handleFormChange} placeholder="Type branch name..." className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" />
                      <datalist id="branches-list-options">
                        {BRANCHES_LIST.map((b, i) => <option key={i} value={b} />)}
                      </datalist>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Yard Date</label>
                      <input type="date" name="yardDate" value={formData.yardDate} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Order Cancel Date</label>
                      <input type="date" name="orderCancelDate" value={formData.orderCancelDate} onChange={handleFormChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Total Payment (Rs.)</label>
                      <input type="number" name="chargeAmount" value={formData.chargeAmount} onChange={handleFormChange} placeholder="0" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-[#8B151B] font-bold text-sm" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <label className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                      <input type="checkbox" name="seizerSpecialApprove" checked={formData.seizerSpecialApprove} onChange={handleFormChange} className="w-4 h-4 accent-[#8B151B]" />
                      <span className="text-xs font-semibold text-slate-700">Seizer Payment: Special Approve</span>
                    </label>
                    <label className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                      <input type="checkbox" name="informToSeizer" checked={formData.informToSeizer} onChange={handleFormChange} className="w-4 h-4 accent-[#8B151B]" />
                      <span className="text-xs font-semibold text-slate-700">Inform to Seizer</span>
                    </label>
                    <label className="flex items-center gap-2.5 p-3 bg-rose-50 border border-rose-200 rounded-xl cursor-pointer sm:col-span-2">
                      <input type="checkbox" name="specialTerminationCase" checked={formData.specialTerminationCase} onChange={handleFormChange} className="w-4 h-4 accent-rose-700" />
                      <span className="text-xs font-semibold text-rose-800">Special Termination Letter Case: Inform Mr. Athula or Mr. Indika</span>
                    </label>
                  </div>

                  <div className="flex gap-3 pt-4 border-t border-slate-200">
                    <button type="button" onClick={() => setWizardStep(1)} className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm inline-flex items-center justify-center gap-1.5">
                      <ChevronLeft className="w-4 h-4" /> Back to Main
                    </button>
                    <button type="button" onClick={submitForm} className="flex-1 py-3 bg-[#8B151B] hover:bg-[#700f14] text-white font-semibold rounded-xl text-sm transition-colors">
                      Save Full Entry
                    </button>
                  </div>
                </div>
              )}
              </div>
            </div>
          )}

          {/* SEND TO YARD TAB */}
          {activeTab === 'yardfiles' && (
            <div className="max-w-6xl mx-auto space-y-6">
              {/* Section Illustration Header */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
                <div className="md:col-span-8 p-6 flex flex-col justify-center gap-2">
                  <div className="text-xs font-semibold text-[#8B151B]">Physical Document Dispatch</div>
                  <h2 className="text-xl font-bold text-slate-900">Yard File Dispatch &amp; Handover Tracking</h2>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                    Log physical packets sent to yard locations including MTA6, ID Copies, Inventory sheets, Client Handover Letters, and HFORM records with recipient EPF verification.
                  </p>
                  <div className="pt-1 text-xs text-slate-500 font-mono tabular-nums">
                    <strong className="text-slate-900">{safeYardFiles.length}</strong> recorded dispatches in vault
                  </div>
                </div>
                <div className="md:col-span-4 bg-slate-50 flex items-center justify-center overflow-hidden min-h-[160px]">
                  <img
                    src={yardFileDispatch}
                    alt="Legal vehicle file dispatch to yard illustration"
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-48 object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = 'flex';
                      }
                    }}
                  />
                  <div className="hidden flex-col items-center justify-center p-6 text-slate-400">
                    <Send className="w-10 h-10 text-[#8B151B]/50 mb-1.5" />
                    <span className="text-xs font-semibold">Yard File Dispatch</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200">
                  <h2 className="text-lg font-bold text-slate-900 mb-1">Send Files To Yard</h2>
                  <p className="text-xs text-slate-500 mb-5">Record physical file dispatch and attached documents.</p>
                <form onSubmit={submitYardDispatch} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Contract No *</label>
                      <input type="text" value={yardDispatch.contractNo} onChange={e => setYardDispatch({ ...yardDispatch, contractNo: e.target.value })} placeholder="WGFBA055203" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono uppercase font-semibold text-sm" required />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle No *</label>
                      <input type="text" value={yardDispatch.vehicleNo} onChange={e => setYardDispatch({ ...yardDispatch, vehicleNo: e.target.value })} placeholder="SP-BJK-1182" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono uppercase font-semibold text-sm" required />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Recipient Name *</label>
                      <input type="text" value={yardDispatch.toWhom} onChange={e => setYardDispatch({ ...yardDispatch, toWhom: e.target.value })} placeholder="Officer Name" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" required />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">EPF No *</label>
                      <input type="text" value={yardDispatch.epfNo} onChange={e => setYardDispatch({ ...yardDispatch, epfNo: e.target.value })} placeholder="EPF Number" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm" required />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Date Sent *</label>
                    <input type="date" value={yardDispatch.sentDate} onChange={e => setYardDispatch({ ...yardDispatch, sentDate: e.target.value })} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm" required />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {[
                      ['sentMTA6', 'MTA6'],
                      ['sentIDCopy', 'ID Copy'],
                      ['sentInventory', 'Inventory'],
                      ['sentClientLetter', 'Client Hand Over Letter'],
                      ['sentHFORM', 'HFORM']
                    ].map(([field, label]) => (
                      <label key={field} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                        <input type="checkbox" checked={Boolean(yardDispatch[field])} onChange={e => setYardDispatch(prev => ({ ...prev, [field]: e.target.checked }))} className="w-4 h-4 accent-[#8B151B]" />
                        <span className="text-xs font-semibold text-slate-700">{label}</span>
                      </label>
                    ))}
                  </div>
                  <button type="submit" className="w-full py-3 bg-[#8B151B] hover:bg-[#700f14] text-white font-semibold rounded-xl transition-colors text-sm">
                    Record Dispatch
                  </button>
                </form>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900">Dispatch History</h2>
                  <span className="text-xs font-mono text-slate-500">{safeYardFiles.length} logged</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-3 max-h-[520px]">
                  {safeYardFiles.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-400">No recorded dispatches yet.</div>
                  ) : (
                    safeYardFiles.map(f => (
                      <div key={f?.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-start gap-3">
                        <div>
                          <div className="font-mono font-bold text-sm text-[#8B151B]">
                            {String(f?.contractNo || '')} · {String(f?.vehicleNo || '')}
                          </div>
                          <div className="text-xs text-slate-700 mt-1">
                            To: <strong>{String(f?.toWhom || '')}</strong> · EPF: <span className="font-mono">{String(f?.epfNo || '')}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {String(f?.sentDate || 'No Date')} · {String(f?.docs || 'No Docs Marked')}
                          </div>
                        </div>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      </div>
                    ))
                  )}
                </div>
                </div>
              </div>
            </div>
          )}

          {/* SEIZER REGISTER TAB */}
          {activeTab === 'seizers' && (
            <div className="max-w-6xl mx-auto space-y-6">
              {/* Section Illustration Header */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
                <div className="md:col-span-8 p-6 flex flex-col justify-center gap-2">
                  <div className="text-xs font-semibold text-[#8B151B]">KYC &amp; Payment Registry</div>
                  <h2 className="text-xl font-bold text-slate-900">Seizer Directory &amp; Document Vault</h2>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                    Maintain verified seizer NIC records, contact numbers, bank account details, passbook scans, and portrait photos with automatic compression and persistent local storage.
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                    <span><strong className="text-slate-900">{safeSeizers.length}</strong> registered seizers</span>
                    <span aria-hidden="true">·</span>
                    <span><strong className="text-emerald-700">{safeSeizers.filter(s => s?.photo).length}</strong> photos</span>
                    <span aria-hidden="true">·</span>
                    <span><strong className="text-slate-900">{safeSeizers.filter(s => s?.passbookImg).length}</strong> passbooks</span>
                  </div>
                </div>
                <div className="md:col-span-4 bg-slate-50 flex items-center justify-center overflow-hidden min-h-[160px]">
                  <img
                    src={seizerVaultRegistry}
                    alt="Seizer verification registry and bank passbook vault illustration"
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-48 object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = 'flex';
                      }
                    }}
                  />
                  <div className="hidden flex-col items-center justify-center p-6 text-slate-400">
                    <Users className="w-10 h-10 text-[#8B151B]/50 mb-1.5" />
                    <span className="text-xs font-semibold">Seizer Registry Vault</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Register New Seizer Form */}
                <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 h-fit">
                  <h2 className="text-lg font-bold text-slate-900 mb-1">Register New Seizer</h2>
                  <p className="text-xs text-slate-500 mb-5">Photos and passbook scans are compressed automatically and saved permanently.</p>

                <form onSubmit={submitNewSeizer} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">1. Seizer Name *</label>
                    <input
                      type="text"
                      value={newSeizer.name}
                      onChange={e => setNewSeizer({ ...newSeizer, name: e.target.value })}
                      placeholder="Mr. A.B. Perera"
                      className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-[#8B151B]"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">2. Seizer NIC *</label>
                      <input
                        type="text"
                        value={newSeizer.nic}
                        onChange={e => setNewSeizer({ ...newSeizer, nic: e.target.value })}
                        placeholder="851234567v"
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm focus:outline-none focus:border-[#8B151B]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Contact Phone</label>
                      <input
                        type="text"
                        value={newSeizer.phone}
                        onChange={e => setNewSeizer({ ...newSeizer, phone: e.target.value })}
                        placeholder="07XXXXXXXX"
                        className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm focus:outline-none focus:border-[#8B151B]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">3. Bank Account Number *</label>
                    <input
                      type="text"
                      value={newSeizer.accountNo}
                      onChange={e => setNewSeizer({ ...newSeizer, accountNo: e.target.value })}
                      placeholder="Bank Account Number"
                      className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm focus:outline-none focus:border-[#8B151B]"
                      required
                    />
                  </div>

                  {/* Passbook Upload + Live Preview */}
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1.5">Passbook Image Upload</label>
                    {newSeizer.passbookImg && (
                      <div className="mb-2 flex items-center gap-3 p-2 bg-slate-50 rounded-xl border border-slate-200">
                        <img
                          src={newSeizer.passbookImg}
                          alt="Passbook preview"
                          className="w-16 h-12 rounded-lg object-cover border border-slate-200 cursor-pointer"
                          onClick={() => setPreviewImage({ src: newSeizer.passbookImg, title: 'Passbook Preview' })}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-emerald-700">Passbook image attached</div>
                          <div className="text-[11px] text-slate-500">Compressed & ready to save</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNewSeizer(prev => ({ ...prev, passbookImg: '' }));
                            if (passbookInputRef.current) passbookInputRef.current.value = '';
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                          title="Remove image"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    <input
                      ref={passbookInputRef}
                      type="file"
                      accept="image/*"
                      onChange={e => handleFileUploadAsBase64(e, 'passbookImg', false)}
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-rose-50 file:text-[#8B151B] hover:file:bg-rose-100 cursor-pointer"
                    />
                  </div>

                  {/* Seizer Photo Upload + Live Preview */}
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1.5">4. Seizer Photo Upload</label>
                    {newSeizer.photo && (
                      <div className="mb-2 flex items-center gap-3 p-2 bg-slate-50 rounded-xl border border-slate-200">
                        <img
                          src={newSeizer.photo}
                          alt="Seizer preview"
                          className="w-12 h-12 rounded-lg object-cover border border-slate-200 cursor-pointer"
                          onClick={() => setPreviewImage({ src: newSeizer.photo, title: 'Seizer Photo Preview' })}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-emerald-700">Seizer photo attached</div>
                          <div className="text-[11px] text-slate-500">Compressed & ready to save</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNewSeizer(prev => ({ ...prev, photo: '' }));
                            if (photoInputRef.current) photoInputRef.current.value = '';
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                          title="Remove photo"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={e => handleFileUploadAsBase64(e, 'photo', false)}
                      className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-rose-50 file:text-[#8B151B] hover:file:bg-rose-100 cursor-pointer"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={Boolean(uploadingField)}
                    className="w-full py-3 bg-[#8B151B] hover:bg-[#700f14] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                  >
                    {uploadingField ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Processing Image...
                      </>
                    ) : (
                      'Register New Seizer'
                    )}
                  </button>
                </form>
              </div>

              {/* Registered Seizers Vault */}
              <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Registered Seizers Vault</h2>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">{safeSeizers.length} seizer(s) stored permanently</p>
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={seizerSearch}
                      onChange={(e) => setSeizerSearch(e.target.value)}
                      placeholder="Filter name, NIC, acc..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#8B151B]"
                    />
                  </div>
                </div>

                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                  {filteredSeizers.map(s => (
                    <div key={s?.id} className="p-4 bg-slate-50/80 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition-colors">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {s?.photo ? (
                          <img
                            src={s.photo}
                            alt={s.name}
                            onClick={() => setPreviewImage({ src: s.photo, title: `${s.name} — Photo` })}
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200 cursor-pointer shrink-0 hover:opacity-90"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-rose-100 text-[#8B151B] flex items-center justify-center font-bold text-lg shrink-0">
                            {s?.name?.charAt(0) || 'S'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-sm truncate">{String(s?.name || '')}</div>
                          <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono">
                            <span>NIC: {String(s?.nic || '')}</span>
                            {s?.phone && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {s.phone}</span>
                              </>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 font-mono">
                            Acc: {String(s?.accountNo || 'Not Added')}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {s?.passbookImg && (
                          <button
                            type="button"
                            onClick={() => setPreviewImage({ src: s.passbookImg, title: `${s.name} — Bank Passbook` })}
                            className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <ImageIcon className="w-3.5 h-3.5" /> Passbook
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingSeizer({ ...s })}
                          className="px-3 py-1.5 bg-white border border-slate-200 text-[#8B151B] hover:bg-[#8B151B] hover:text-white rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                        >
                          <Camera className="w-3.5 h-3.5" /> Edit / Photos
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => requestDeleteSeizer(s)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Seizer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {filteredSeizers.length === 0 && (
                    <div className="py-10 text-center text-xs text-slate-400">No seizers found matching search.</div>
                  )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS & BACKUP TAB */}
          {activeTab === 'settings' && isAdmin && (
            <div className="max-w-4xl mx-auto space-y-6">
              {/* Section Illustration Header */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
                <div className="md:col-span-8 p-6 flex flex-col justify-center gap-2">
                  <div className="text-xs font-semibold text-[#8B151B]">Local Vault &amp; Data Integrity</div>
                  <h2 className="text-xl font-bold text-slate-900">System Management &amp; Backups</h2>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                    All records, yard dispatches, and compressed seizer photos are persisted locally in IndexedDB and LocalStorage. Export JSON archives regularly for offsite safekeeping.
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                    <span><strong className="text-slate-900">{safeData.length}</strong> entries</span>
                    <span aria-hidden="true">·</span>
                    <span><strong className="text-slate-900">{safeSeizers.length}</strong> seizers</span>
                    <span aria-hidden="true">·</span>
                    <span><strong className="text-slate-900">{safeYardFiles.length}</strong> dispatches</span>
                  </div>
                </div>
                <div className="md:col-span-4 bg-slate-50 flex items-center justify-center overflow-hidden min-h-[160px]">
                  <img
                    src={vaultBackupArchive}
                    alt="Digital archive vault and JSON backup protection illustration"
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-48 object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = 'flex';
                      }
                    }}
                  />
                  <div className="hidden flex-col items-center justify-center p-6 text-slate-400">
                    <Database className="w-10 h-10 text-[#8B151B]/50 mb-1.5" />
                    <span className="text-xs font-semibold">Vault Archive</span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 lg:p-8 rounded-2xl border border-slate-200 space-y-6">

              <div className="bg-slate-50 border border-slate-200 p-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Full JSON Backup & Restore</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Includes all journal records, seizer bank details, photos, and yard dispatches.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={exportFullBackup}
                    className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-xl text-xs hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Backup
                  </button>
                  <input type="file" ref={backupInputRef} accept=".json" onChange={handleBackupRestore} className="hidden" />
                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="px-4 py-2 bg-white border border-slate-300 text-slate-700 font-semibold rounded-xl text-xs hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" /> Restore
                  </button>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-5 rounded-xl">
                <h3 className="text-sm font-bold text-amber-900">Reset Journal Records Only</h3>
                <p className="text-xs text-amber-800 mt-1 mb-4">
                  Resets journal entries to default seed data. All registered Seizers, photos, and bank accounts are safely preserved.
                </p>
                <button
                  type="button"
                  onClick={requestResetRecordsOnly}
                  className="px-5 py-2 bg-amber-600 text-white font-semibold rounded-xl hover:bg-amber-700 transition-colors text-xs"
                >
                  Reset Records Only
                </button>
              </div>

              <div className="bg-rose-50 border border-rose-200 p-5 rounded-xl">
                <h3 className="text-sm font-bold text-rose-900">Admin Hard Factory Reset</h3>
                <p className="text-xs text-rose-700 mt-1 mb-4">
                  Danger: Permanently wipes all journal records, yard dispatches, and all seizer bank details and photos.
                </p>
                <button
                  type="button"
                  onClick={requestHardFactoryReset}
                  className="px-5 py-2 bg-[#8B151B] text-white font-semibold rounded-xl hover:bg-[#700f14] transition-colors text-xs"
                >
                  Execute Hard Factory Reset
                </button>
              </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* POPUP DETAILS MODAL */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-mono">Contract: {selectedRecord.contractNo}</h3>
                <p className="text-xs text-slate-500 font-mono">Vehicle No: {selectedRecord.vehicleNo} · {selectedRecord.vehicleType}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingRecord({ ...selectedRecord });
                    setSelectedRecord(null);
                  }}
                  className="px-3.5 py-2 bg-[#8B151B] text-white rounded-xl text-xs font-semibold hover:bg-[#700f14] transition-colors inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit Record
                </button>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pb-4 border-b border-slate-200">
                <span className={`font-bold ${
                  getOrderExpiryInfo(selectedRecord.orderPrintDate, selectedRecord.status, selectedRecord.orderCancelDate).status === 'ACTIVE'
                    ? 'text-emerald-700'
                    : selectedRecord.status === 'CANCELED'
                      ? 'text-slate-600'
                      : 'text-rose-700'
                }`}>
                  Status: {getOrderExpiryInfo(selectedRecord.orderPrintDate, selectedRecord.status, selectedRecord.orderCancelDate).status}
                </span>
                <span className="text-slate-300">·</span>
                <span>Method: <strong className="text-slate-900">{selectedRecord.actionType}</strong></span>
                <span className="text-slate-300">·</span>
                <span>Charge: <strong className="text-slate-900">{selectedRecord.chargeType || 'Seizing Charge'}</strong></span>
                <span className="text-slate-300">·</span>
                <span>
                  Audit:{' '}
                  {getPendingSubOptionsCount(selectedRecord) > 0 ? (
                    <strong className="text-amber-700">{getPendingSubOptionsCount(selectedRecord)} Pending</strong>
                  ) : (
                    <strong className="text-emerald-700">Complete</strong>
                  )}
                </span>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-2.5">1. Order & Client Details</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">Client Name</span>
                    <strong className="text-slate-900 text-sm">{selectedRecord.clientName || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Serial No (Order)</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.serialNo || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Seizer Name</span>
                    <strong className="text-slate-900">{selectedRecord.seizerName || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Seizer ID (NIC)</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.seizerID || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Seized Date</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.seizedDate || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Documents</span>
                    <strong className="text-slate-900">{selectedRecord.docs || 'None'}</strong>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-2.5">2. Handover & Release Information</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">Hand Over By</span>
                    <strong className="text-slate-900">{selectedRecord.handOverBy || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Hand Over Date</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.handOverDate || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Vehicle Status</span>
                    <strong className="text-slate-900">{selectedRecord.vehicleCondition || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Release Type</span>
                    <strong className="text-slate-900">{selectedRecord.releaseType || 'Not Selected'}</strong>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-2.5">3. Movement & Yard Sub-Options</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">Order Print Date</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.orderPrintDate || <span className="text-amber-700">Pending</span>}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Order Issued Date</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.orderIssuedDate || <span className="text-amber-700">Pending</span>}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Yard Location</span>
                    <strong className="text-slate-900">{selectedRecord.yardLocation === '0' ? 'Not In Yard' : (selectedRecord.yardLocation || 'N/A')}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Hand Over Branch</span>
                    <strong className="text-slate-900">{selectedRecord.handOverBranch || 'None'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">H Number</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.hNumber || <span className="text-amber-700">Pending</span>}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Recovery Officer</span>
                    <strong className="text-slate-900">{selectedRecord.recoveryOfficer || <span className="text-amber-700">Pending</span>}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Yard Date</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.yardDate || <span className="text-amber-700">Pending</span>}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Order Cancel Date</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.orderCancelDate || 'None'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Reprocess Request</span>
                    <strong className="text-slate-900">{selectedRecord.reprocessRequest || 'Pending'}</strong>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-2.5">4. Financials & Approvals</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">Payment ({selectedRecord.chargeType || 'Fee'})</span>
                    <strong className="font-mono text-[#8B151B] text-base">Rs. {formatCurrency(selectedRecord.chargeAmount)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Client Paid / Seizer Status</span>
                    <strong className="text-slate-900">{selectedRecord.clientPaid || 'No'} · {selectedRecord.seizerPaymentStatus || 'Pending'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Payment Release Date</span>
                    <strong className="font-mono text-slate-900">{selectedRecord.seizerPaymentReleaseDate || <span className="text-amber-700">Pending</span>}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Special Approve</span>
                    <strong className="text-slate-900">{selectedRecord.seizerSpecialApprove ? 'Yes' : 'No'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Inform to Seizer</span>
                    <strong className="text-slate-900">{selectedRecord.informToSeizer ? 'Yes' : 'No'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Special Termination</span>
                    <strong className="text-slate-900">{selectedRecord.specialTerminationCase ? 'Inform Mr. Athula / Mr. Indika' : 'None'}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULL EDIT RECORD & SUB-OPTIONS MODAL */}
      {editingRecord && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 lg:p-8">
            <div className="flex justify-between items-center mb-5 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Journal Entry & Sub-Options</h3>
                <p className="text-xs text-slate-500 font-mono">
                  {editingRecord.contractNo} · {editingRecord.vehicleNo}
                </p>
              </div>
              <button onClick={() => setEditingRecord(null)} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Section 1: Core Fields */}
              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-3">Core Entry Details</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Contract No</label>
                    <input type="text" name="contractNo" value={editingRecord.contractNo || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono font-bold uppercase" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle No</label>
                    <input type="text" name="vehicleNo" value={editingRecord.vehicleNo || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono font-bold uppercase" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Client Name</label>
                    <input type="text" name="clientName" value={editingRecord.clientName || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Serial No</label>
                    <input type="text" name="serialNo" value={editingRecord.serialNo || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle Category</label>
                    <select name="vehicleType" value={editingRecord.vehicleType || 'Motorcycle'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option>Motorcycle</option>
                      <option>Three-wheeler</option>
                      <option>Car</option>
                      <option>Lorry</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Action Type</label>
                    <select name="actionType" value={editingRecord.actionType || 'Seized'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="Order Issued">Order Issued</option>
                      <option value="Seized">Seized</option>
                      <option value="Handover">Handover</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Seizer Name</label>
                    <select value={editingRecord.seizerName || ''} onChange={(e) => handleEditSeizerSelect(e.target.value)} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="">Select Seizer</option>
                      {safeSeizers.map(s => <option key={s.id} value={s.name}>{s.name} ({s.nic})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Seized Date</label>
                    <input type="date" name="seizedDate" value={editingRecord.seizedDate || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Hand Over Date</label>
                    <input type="date" name="handOverDate" value={editingRecord.handOverDate || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                </div>
              </div>

              {/* Section 2: Sub-Options & Yard */}
              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-3">Order, Yard & Sub-Options</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Charge Type</label>
                    <select name="chargeType" value={editingRecord.chargeType || 'Seizing Charge'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-bold text-[#8B151B]">
                      <option value="Transport Charge">Transport Charge (Handover)</option>
                      <option value="Seizing Charge">Seizing Charge (Seized)</option>
                      <option value="Transport / Seizing">Transport / Seizing</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Hand Over By</label>
                    <select name="handOverBy" value={editingRecord.handOverBy || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="">N/A / Not Yet Handed Over</option>
                      <option value="Client">Client</option>
                      <option value="3rd Party">3rd Party</option>
                      <option value="Guarantor">Guarantor</option>
                      <option value="Other Party">Other Party</option>
                      <option value="Other">Other (Legacy)</option>
                      <option value="Police">Police</option>
                      <option value="Court">Court</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle Condition</label>
                    <select name="vehicleCondition" value={editingRecord.vehicleCondition || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="">N/A</option>
                      <option value="Running Condition">Running Condition</option>
                      <option value="Towing Condition">Towing Condition</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Release Type</label>
                    <select name="releaseType" value={editingRecord.releaseType || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="">None</option>
                      <option value="Mortgage Release">Mortgage Release</option>
                      <option value="Garage Release">Garage Release</option>
                      <option value="Court Release">Court Release</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Order Print Date</label>
                    <input type="date" name="orderPrintDate" value={editingRecord.orderPrintDate || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Order Issued Date</label>
                    <input type="date" name="orderIssuedDate" value={editingRecord.orderIssuedDate || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Seizer Payment Release</label>
                    <input type="date" name="seizerPaymentReleaseDate" value={editingRecord.seizerPaymentReleaseDate || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Reprocess Request</label>
                    <select name="reprocessRequest" value={editingRecord.reprocessRequest || 'Pending'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="Pending">Pending</option>
                      <option value="Done">Done</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">H Number</label>
                    <input type="text" name="hNumber" value={editingRecord.hNumber || ''} onChange={handleEditChange} placeholder="e.g. H-1199" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-xs" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Yard Location</label>
                    <select
                      name="yardLocation"
                      value={(!editingRecord.seizedDate && (!editingRecord.handOverBy || editingRecord.handOverBy === 'N/A')) ? '0' : (editingRecord.yardLocation || 'Kurunegala Yard')}
                      onChange={handleEditChange}
                      disabled={!editingRecord.seizedDate && (!editingRecord.handOverBy || editingRecord.handOverBy === 'N/A')}
                      className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold disabled:opacity-60"
                    >
                      <option value="0">0 - Not Seized / Not Handed Over</option>
                      <option value="Kurunegala Yard">Kurunegala Yard</option>
                      <option value="Homagama Yard">Homagama Yard</option>
                      <option value="Offsite">Offsite</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Recovery Officer</label>
                    <input type="text" name="recoveryOfficer" value={editingRecord.recoveryOfficer || ''} onChange={handleEditChange} placeholder="Officer Name" className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Hand Over Branch</label>
                    <input list="edit-branches-datalist" name="handOverBranch" value={editingRecord.handOverBranch || ''} onChange={handleEditChange} placeholder="Branch name..." className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs" />
                    <datalist id="edit-branches-datalist">
                      {BRANCHES_LIST.map((b, i) => <option key={i} value={b} />)}
                    </datalist>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Yard Date</label>
                    <input type="date" name="yardDate" value={editingRecord.yardDate || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Order Cancel Date</label>
                    <input type="date" name="orderCancelDate" value={editingRecord.orderCancelDate || ''} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Payment Amount (Rs.)</label>
                    <input type="number" name="chargeAmount" value={editingRecord.chargeAmount || '0'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-[#8B151B] font-bold text-xs" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Client Paid</label>
                    <select name="clientPaid" value={editingRecord.clientPaid || 'No'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Seizer Payment Status</label>
                    <select name="seizerPaymentStatus" value={editingRecord.seizerPaymentStatus || 'Pending'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="Pending">Pending</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Record Status</label>
                    <select name="status" value={editingRecord.status || 'ACTIVE'} onChange={handleEditChange} className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs font-semibold">
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="EXPIRED">EXPIRED</option>
                      <option value="CANCELED">CANCELED</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Documents Checklist */}
              <div>
                <h4 className="text-xs font-bold text-slate-500 mb-2">Attached Documents</h4>
                <div className="flex flex-wrap gap-2">
                  {DOC_OPTIONS.map(([, label]) => {
                    const checked = parseDocsList(editingRecord.docs).has(label);
                    return (
                      <label key={label} className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => handleEditDocToggle(label, e.target.checked)}
                          className="w-4 h-4 accent-[#8B151B]"
                        />
                        {label}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Approval Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                  <input type="checkbox" name="seizerSpecialApprove" checked={Boolean(editingRecord.seizerSpecialApprove)} onChange={handleEditChange} className="w-4 h-4 accent-[#8B151B]" />
                  <span className="text-xs font-semibold text-slate-700">Seizer Payment: Special Approve</span>
                </label>
                <label className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                  <input type="checkbox" name="informToSeizer" checked={Boolean(editingRecord.informToSeizer)} onChange={handleEditChange} className="w-4 h-4 accent-[#8B151B]" />
                  <span className="text-xs font-semibold text-slate-700">Inform to Seizer</span>
                </label>
                <label className="flex items-center gap-2.5 p-3 bg-rose-50 border border-rose-200 rounded-xl cursor-pointer sm:col-span-2">
                  <input type="checkbox" name="specialTerminationCase" checked={Boolean(editingRecord.specialTerminationCase)} onChange={handleEditChange} className="w-4 h-4 accent-rose-700" />
                  <span className="text-xs font-semibold text-rose-800">Special Termination Letter Case: Inform Mr. Athula or Mr. Indika</span>
                </label>
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-200">
                <button type="button" onClick={() => setEditingRecord(null)} className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm">
                  Cancel
                </button>
                <button type="button" onClick={saveUpdatedRecord} className="flex-1 py-3 bg-[#8B151B] hover:bg-[#700f14] text-white font-semibold rounded-xl text-sm transition-colors">
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT SEIZER MODAL */}
      {editingSeizer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6">
            <div className="flex justify-between items-center mb-5 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Seizer & Documents</h3>
                <p className="text-xs text-slate-500 font-mono">{editingSeizer.name} · {editingSeizer.nic}</p>
              </div>
              <button onClick={() => setEditingSeizer(null)} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={saveUpdatedSeizer} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Seizer Name *</label>
                  <input
                    type="text"
                    value={editingSeizer.name || ''}
                    onChange={(e) => setEditingSeizer({ ...editingSeizer, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">NIC *</label>
                  <input
                    type="text"
                    value={editingSeizer.nic || ''}
                    onChange={(e) => setEditingSeizer({ ...editingSeizer, nic: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Bank Account Number *</label>
                  <input
                    type="text"
                    value={editingSeizer.accountNo || ''}
                    onChange={(e) => setEditingSeizer({ ...editingSeizer, accountNo: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={editingSeizer.phone || ''}
                    onChange={(e) => setEditingSeizer({ ...editingSeizer, phone: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Bank Passbook Image</label>
                {editingSeizer.passbookImg && (
                  <div className="mb-2 flex items-center gap-3 p-2 bg-slate-50 rounded-xl border border-slate-200">
                    <img
                      src={editingSeizer.passbookImg}
                      alt="Passbook"
                      onClick={() => setPreviewImage({ src: editingSeizer.passbookImg, title: `${editingSeizer.name} — Bank Passbook` })}
                      className="h-16 w-24 rounded-lg border border-slate-200 object-cover cursor-pointer"
                    />
                    <div className="flex-1 text-xs text-slate-600">Click thumbnail to enlarge</div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSeizer({ ...editingSeizer, passbookImg: '' });
                        if (editPassbookInputRef.current) editPassbookInputRef.current.value = '';
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <input
                  ref={editPassbookInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUploadAsBase64(e, 'passbookImg', true)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-rose-50 file:text-[#8B151B]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Seizer Photo</label>
                {editingSeizer.photo && (
                  <div className="mb-2 flex items-center gap-3 p-2 bg-slate-50 rounded-xl border border-slate-200">
                    <img
                      src={editingSeizer.photo}
                      alt="Seizer"
                      onClick={() => setPreviewImage({ src: editingSeizer.photo, title: `${editingSeizer.name} — Photo` })}
                      className="h-16 w-16 rounded-lg border border-slate-200 object-cover cursor-pointer"
                    />
                    <div className="flex-1 text-xs text-slate-600">Click thumbnail to enlarge</div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSeizer({ ...editingSeizer, photo: '' });
                        if (editPhotoInputRef.current) editPhotoInputRef.current.value = '';
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <input
                  ref={editPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUploadAsBase64(e, 'photo', true)}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-rose-50 file:text-[#8B151B]"
                />
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-200">
                <button type="button" onClick={() => setEditingSeizer(null)} className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(uploadingField)}
                  className="flex-1 py-2.5 bg-[#8B151B] hover:bg-[#700f14] disabled:opacity-60 text-white font-semibold rounded-xl text-sm transition-colors"
                >
                  {uploadingField ? 'Processing Image...' : 'Save Documents'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IMAGE LIGHTBOX MODAL */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">{previewImage.title}</span>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh]">
              <img src={previewImage.src} alt={previewImage.title} className="max-h-[70vh] w-auto object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}

      {/* ADMIN LOGIN MODAL */}
      {showLogin && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-sm shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Admin Authentication</h3>
            <p className="text-xs text-slate-500 mb-4">Sign in to access delete actions and system resets.</p>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="text"
                placeholder="Username (Admin)"
                value={loginCreds.user}
                onChange={e => setLoginCreds({ ...loginCreds, user: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-[#8B151B]"
                required
              />
              <input
                type="password"
                placeholder="Password"
                value={loginCreds.pass}
                onChange={e => setLoginCreds({ ...loginCreds, pass: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm font-medium focus:outline-none focus:border-[#8B151B]"
                required
              />
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowLogin(false)} className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="flex-1 py-2.5 bg-[#8B151B] hover:bg-[#700f14] text-white rounded-xl text-sm font-semibold">
                  Login
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IN-APP CONFIRMATION / PASSWORD MODAL */}
      {confirmModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-2">{confirmModal.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">{confirmModal.message}</p>
            {confirmModal.requirePassword && (
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Enter Admin Password (901001)"
                className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-sm mb-4 focus:outline-none focus:border-[#8B151B]"
              />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => confirmModal.onConfirm(confirmPassword)}
                className={`flex-1 py-2.5 text-white rounded-xl text-xs font-semibold ${
                  confirmModal.danger ? 'bg-[#8B151B] hover:bg-[#700f14]' : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NON-BLOCKING TOAST STACK */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${
              toast.type === 'error'
                ? 'bg-rose-950 text-rose-50 border-rose-800'
                : toast.type === 'info'
                  ? 'bg-slate-900 text-slate-50 border-slate-700'
                  : 'bg-emerald-950 text-emerald-50 border-emerald-800'
            }`}
          >
            <span>{toast.message}</span>
            <button
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
              className="opacity-70 hover:opacity-100 shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* GEMINI YARD ASSISTANT DRAWER & LAUNCHER */}
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Open Yard Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#8B151B] hover:bg-[#700f14] text-white text-xs font-semibold shadow-lg transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="hidden sm:inline">Ask Yard Assistant</span>
        </button>
      )}

      <YardChatbot
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        yardSummary={yardSummary}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
