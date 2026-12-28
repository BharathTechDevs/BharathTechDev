import React, { useState, useEffect } from 'react';
import { 
  BrainCircuit, Smartphone, Globe, Cpu, Palette, Users, 
  Sparkles, CheckCircle, ArrowRight, ClipboardCheck, ArrowUpRight,
  Edit2, Save, X, Lock, Key, Copy, Play, RefreshCw, Send, Terminal, 
  Settings, Database, AppWindow, Eye, Check, ChevronRight, Layout,
  Laptop, Server, Clock, Calendar, Shield, HelpCircle, Star, Download,
  Phone, Mail, MessageSquare, FileText, QrCode, MessageCircle, ExternalLink, ShieldCheck,
  Github, Linkedin, CheckCircle2, Code, Trash2, AlertTriangle, DollarSign, ShieldAlert, PhoneCall
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import MarqueeTicker from './MarqueeTicker';
import { PROJECT_EXAMPLES } from '../data';
import { getDynamicServices, saveDynamicServices } from '../utils/dynamicData';
import { ServiceEnquiry, Service, AppUser } from '../types';
import { DatabaseEngine, ServiceRegistration, EnquiryItem, PaymentTransaction, ChatConversation, FileRecord } from '../utils/dbEngine';
import PhonePeScannerCard from './PhonePeScannerCard';
import { openUpiApp, generateUpiUrl, getActiveMerchantUpi, DEFAULT_BHUVAN_UPI } from '../utils/paymentLinks';
import { getLeaderPhoto } from '../utils/leaderPhotos';
import { downloadServiceSpecPdf, triggerFileDownload } from '../utils/workshopAssetGenerator';
import ServiceChatRoom from './ServiceChatRoom';
import UidRecoveryPanel from './UidRecoveryPanel';
import { buildPublicShareUrl } from '../utils/shareUrl';

interface ServicesProps {
  onPayDeposit?: (details: { clientName: string; email: string; category: string; amount: number }) => void;
  onSelectService?: (serviceId: string) => void;
}

export default function Services({ onPayDeposit, onSelectService }: ServicesProps) {
  const [services, setServices] = useState(getDynamicServices);
  const [activeTab, setActiveTab] = useState<'app' | 'website' | 'webpage'>('app');
  
  // States for live forms
  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [requirements, setRequirements] = useState('');
  const [budget, setBudget] = useState('');
  const [timeline, setTimeline] = useState('');
  const [depositAmount, setDepositAmount] = useState<number>(10000);
  
  // Admin inline editing states
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [tempPrice, setTempPrice] = useState<number>(0);
  const [isAdmin, setIsAdmin] = useState(() => {
    return localStorage.getItem('scoders_admin_auth') === 'true';
  });

  // Sync current user state
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => {
    try {
      const saved = localStorage.getItem('scoders_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const computeUnlockedServiceKeys = (userObj: AppUser | null) => {
    let keys: Record<string, any> = {};
    const saved = localStorage.getItem('scoders_registered_services');
    if (saved) {
      try {
        keys = JSON.parse(saved) || {};
      } catch {}
    }

    const activeEmail = String(userObj?.email || '').trim().toLowerCase();
    const sessionUids = new Set(DatabaseEngine.getSessionUnlockedUids());

    try {
      const dbRegs = DatabaseEngine.getServiceRegistrations();
      if (Array.isArray(dbRegs)) {
        for (const reg of dbRegs) {
          if (
            reg.projectStatus === 'Cancelled' ||
            (reg.projectStatus as string) === 'Revoked' ||
            Boolean((reg as any).isRevoked)
          ) {
            continue;
          }
          const regKey = String(reg.uniqueKey || '').trim().toUpperCase();
          const regEmail = String(reg.clientProfile?.email || '').trim().toLowerCase();
          const belongsToUser = Boolean(activeEmail && regEmail === activeEmail);
          const unlockedInSession = Boolean(regKey && sessionUids.has(regKey));
          if (reg.serviceId && regKey && (belongsToUser || unlockedInSession) && !keys[reg.serviceId]) {
            keys[reg.serviceId] = {
              key: regKey,
              name: reg.clientProfile?.name || 'Registered Client',
              email: regEmail,
              phone: reg.clientProfile?.phone || '',
              role: reg.clientProfile?.company || 'Client Partner',
              requirements: reg.projectRequirements,
              budget: reg.budget,
              timeline: reg.timeline,
              chatId: reg.chatId || `chat-svc-${regKey}`,
              timestamp: reg.registrationDate || new Date().toISOString()
            };
          }
        }
      }
    } catch {}
    return keys;
  };

  // Access control state persistence (scoped strictly to current authenticated client or verified session UIDs)
  const [registeredKeys, setRegisteredKeys] = useState<{
    [serviceId: string]: {
      key: string;
      name: string;
      email: string;
      phone?: string;
      purpose?: string;
      role?: string;
      requirements?: string;
      notes?: string;
      budget?: string;
      timeline?: string;
      timestamp: string;
      chatId?: string;
    }
  }>(() => computeUnlockedServiceKeys(currentUser));

  // Modals controller
  const [registeringService, setRegisteringService] = useState<Service | null>(null);
  const [activeWorkspaceService, setActiveWorkspaceService] = useState<Service | null>(null);

  // T&C Acceptance Flow States
  const [isTcModalOpen, setIsTcModalOpen] = useState(false);
  const [pendingWorkspaceService, setPendingWorkspaceService] = useState<Service | null>(null);
  const [pendingWorkspaceKey, setPendingWorkspaceKey] = useState<string>('');
  const [tcAgreedChecked, setTcAgreedChecked] = useState(false);
  const [tcSaving, setTcSaving] = useState(false);
  const [tcError, setTcError] = useState<string | null>(null);
  const [activeTcRecord, setActiveTcRecord] = useState<any | null>(null);

  const launchServiceWorkspace = async (service: Service | null, explicitKey?: string) => {
    if (!service) {
      setActiveWorkspaceService(null);
      setActiveTcRecord(null);
      return;
    }
    const sId = service.id;
    const k = String(explicitKey || registeredKeys[sId]?.key || regSuccessKey || 'DEFAULT').trim().toUpperCase();

    // Always verify acceptance directly against the database (fail-closed: never bypass on localStorage alone)
    const check = await DatabaseEngine.checkServiceTcAcceptance(sId, k);
    if (!check.accepted) {
      setPendingWorkspaceService(service);
      setPendingWorkspaceKey(k);
      setTcAgreedChecked(false);
      setTcError(null);
      setIsTcModalOpen(true);
      setRegisteringService(null);
      return;
    }

    setActiveTcRecord(check.record);
    setActiveWorkspaceService(service);
    setRegisteringService(null);
  };

  const handleAcceptTcAndProceed = async () => {
    if (!tcAgreedChecked) {
      setTcError('You must agree to all Terms & Conditions, Payment Policies, Privacy Policies, and Project Development Policies to proceed.');
      return;
    }
    if (!pendingWorkspaceService || tcSaving) return;
    const sId = pendingWorkspaceService.id;
    const k = String(pendingWorkspaceKey || 'DEFAULT').trim().toUpperCase();
    const now = new Date();
    const acceptancePayload = {
      serviceId: sId,
      serviceTitle: pendingWorkspaceService.title,
      uniqueKey: k,
      acceptedAt: now.toISOString(),
      acceptedDate: now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }),
      acceptedTime: `${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })} IST`,
      email: registeredKeys[sId]?.email || regEmail || currentUser?.email || '',
      clientName: registeredKeys[sId]?.name || regName || currentUser?.name || '',
      status: 'AGREED' as const,
      agreedCheckbox: true,
      policyVersion: 'v1.0',
    };

    setTcSaving(true);
    setTcError(null);
    try {
      const saved = await DatabaseEngine.recordServiceTcAcceptance(acceptancePayload);
      if (!saved.success) {
        setTcError(saved.error || 'Could not save your acceptance to the database. Please try again.');
        return;
      }
      setActiveTcRecord(saved.record || acceptancePayload);
      setIsTcModalOpen(false);
      setTcAgreedChecked(false);
      setTcError(null);
      setActiveWorkspaceService(pendingWorkspaceService);
      setPendingWorkspaceService(null);
      setPendingWorkspaceKey('');
    } finally {
      setTcSaving(false);
    }
  };
  
  // Registration form states
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState('');
  const [regRequirements, setRegRequirements] = useState('');
  const [regBudget, setRegBudget] = useState('');
  const [regTimeline, setRegTimeline] = useState('');
  const [regSuccessKey, setRegSuccessKey] = useState<string | null>(null);
  const [regSuccessMeta, setRegSuccessMeta] = useState<{
    email: string;
    validUntil?: string;
    deduplicated?: boolean;
    emailSent?: boolean;
    emailFrom?: string;
    deliveryMode?: string;
    realEmailDelivered?: boolean;
    emailError?: string;
    previewUrl?: string;
  } | null>(null);
  const [resendingSvcEmail, setResendingSvcEmail] = useState(false);
  const [resendSvcStatus, setResendSvcStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [serviceSubmitting, setServiceSubmitting] = useState(false);
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [modalMode, setModalMode] = useState<'register' | 'enterKey' | 'recover'>('register');
  const [inputtedKey, setInputtedKey] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);

  // QR Payment States in Services Modal
  const [qrPayAmount, setQrPayAmount] = useState<number>(5000);
  const [qrPayUtr, setQrPayUtr] = useState('');
  const [qrPayVerifying, setQrPayVerifying] = useState(false);
  const [qrPayError, setQrPayError] = useState<string | null>(null);
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);

  useEffect(() => {
    const handleSyncAuth = () => {
      setIsAdmin(localStorage.getItem('scoders_admin_auth') === 'true');
      let parsedUser: AppUser | null = null;
      try {
        const savedUser = localStorage.getItem('scoders_user');
        parsedUser = savedUser ? JSON.parse(savedUser) : null;
      } catch {}
      setCurrentUser(parsedUser);
      setRegisteredKeys(computeUnlockedServiceKeys(parsedUser));
    };
    window.addEventListener('scoders_auth_change', handleSyncAuth);
    window.addEventListener('scoders_sessions_change', handleSyncAuth);
    window.addEventListener('focus', handleSyncAuth);

    // Check for direct service key link from email button (?key=BTD-SERV-XXXX)
    try {
      const params = new URLSearchParams(window.location.search);
      const keyParam = params.get('key') || params.get('serviceKey');
      if (keyParam) {
        setInputtedKey(keyParam.toUpperCase());
        setModalMode('enterKey');
        if (services.length > 0) {
          setRegisteringService(services[0]);
        }
      }
    } catch (e) {}

    return () => {
      window.removeEventListener('scoders_auth_change', handleSyncAuth);
      window.removeEventListener('scoders_sessions_change', handleSyncAuth);
      window.removeEventListener('focus', handleSyncAuth);
    };
  }, []);

  // Pre-populate registration fields if user is logged in
  useEffect(() => {
    if (currentUser) {
      setRegName(prev => prev || currentUser.name || '');
      setRegEmail(prev => prev || currentUser.email || '');
      if (currentUser.phone && currentUser.phone !== 'Not Specified') {
        setRegPhone(prev => prev || currentUser.phone || '');
      }
    }
  }, [currentUser, registeringService]);

  // Listen to external data changes & sync registeredKeys for current session
  useEffect(() => {
    const reloadServices = () => {
      setServices(getDynamicServices());
      let parsedUser: AppUser | null = null;
      try {
        const savedUser = localStorage.getItem('scoders_user');
        parsedUser = savedUser ? JSON.parse(savedUser) : null;
      } catch {}
      setRegisteredKeys(computeUnlockedServiceKeys(parsedUser));
    };
    window.addEventListener('scoders_data_change', reloadServices);
    window.addEventListener('scoders_db_change', reloadServices);
    window.addEventListener('storage', reloadServices);
    return () => {
      window.removeEventListener('scoders_data_change', reloadServices);
      window.removeEventListener('scoders_db_change', reloadServices);
      window.removeEventListener('storage', reloadServices);
    };
  }, []);

  const handleSavePrice = (serviceId: string) => {
    const updated = services.map(s => s.id === serviceId ? { ...s, price: tempPrice } : s);
    setServices(updated);
    saveDynamicServices(updated);
    setEditingServiceId(null);
    window.dispatchEvent(new Event('scoders_data_change'));
  };

  // Feedback state initialized from localStorage / DatabaseEngine with fallback
  const [feedbacks, setFeedbacks] = useState(() => {
    try {
      const saved = localStorage.getItem('scoders_feedbacks');
      if (saved) return JSON.parse(saved);
      const dbFeeds = DatabaseEngine.getFeedbacks();
      if (dbFeeds && dbFeeds.length > 0) return dbFeeds;
    } catch (e) {
      console.error(e);
    }
    return [
      {
        id: 'FDB-SVC-01',
        type: 'service',
        clientName: 'AgroSmart Billing',
        clientEmail: 'billing@agrosmart.in',
        registrationId: 'REG-SVC-1001',
        rating: 5,
        review: 'The AI orchestration built by S-CODERS has completely optimized our diagnosis turnaround. Incredible expertise in the Gemini SDK and stateful agents!',
        submissionDate: '2026-07-14'
      },
      {
        id: 'FDB-SVC-02',
        type: 'service',
        clientName: 'EdVantage LMS Group',
        clientEmail: 'contact@edvantage.io',
        registrationId: 'REG-SVC-1002',
        rating: 5,
        review: 'S-CODERS delivered our Next.js multi-tenant platform in under 3 weeks. Shreyas, Lokesh, and Bhuvan ensured top-tier UI fidelity and seamless database integration.',
        submissionDate: '2026-07-20'
      },
      {
        id: 'FDB-SVC-03',
        type: 'service',
        clientName: 'Ketan Deshmukh',
        clientEmail: 'ketan@ruralagritech.org',
        registrationId: 'REG-SVC-1003',
        rating: 5,
        review: 'Working with Shreyas and the team was an absolute pleasure. High communication, clean architecture, and transparent milestone updates.',
        submissionDate: '2026-07-28'
      }
    ];
  });

  // Feedback form states
  const [feedAuthorName, setFeedAuthorName] = useState('');
  const [feedRole, setFeedRole] = useState('Client Partner');
  const [feedContent, setFeedContent] = useState('');
  const [feedRating, setFeedRating] = useState<number>(5);
  const [feedSubmitSuccess, setFeedSubmitSuccess] = useState(false);

  const handlePostServiceFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedAuthorName.trim() || !feedContent.trim()) return;

    const newFeed = {
      id: 'FDB-SVC-' + Date.now().toString(),
      type: 'service' as const,
      clientName: feedAuthorName.trim(),
      clientEmail: currentUser?.email || `${feedAuthorName.toLowerCase().replace(/\s+/g, '')}@client.in`,
      registrationId: 'REG-SVC-' + Date.now().toString().slice(-4),
      rating: feedRating,
      review: feedContent.trim(),
      submissionDate: new Date().toISOString().split('T')[0]
    };

    const updated = [newFeed, ...feedbacks];
    setFeedbacks(updated);
    localStorage.setItem('scoders_feedbacks', JSON.stringify(updated));

    try {
      DatabaseEngine.saveFeedbacks(updated);
    } catch (err) {
      console.error("Failed to save feedback to DatabaseEngine:", err);
    }

    // Reset Form
    setFeedAuthorName('');
    setFeedRole('Client Partner');
    setFeedContent('');
    setFeedRating(5);
    setFeedSubmitSuccess(true);
    setTimeout(() => setFeedSubmitSuccess(false), 4000);
  };
  
  const [formSubmitted, setFormSubmitted] = useState<boolean>(false);
  const [savedEnquiries, setSavedEnquiries] = useState<ServiceEnquiry[]>(() => {
    const saved = localStorage.getItem('scoders_enquiries');
    return saved ? JSON.parse(saved) : [];
  });

  // Get matching projects for current category tab
  const categoryProjects = PROJECT_EXAMPLES.filter(proj => proj.category === activeTab);

  const handleTabChange = (tab: 'app' | 'website' | 'webpage') => {
    setActiveTab(tab);
    setFormSubmitted(false);
    setClientName('');
    setEmail('');
    setRequirements('');
    setBudget('');
    setTimeline('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName || !email || !requirements) return;

    const projectTitle = `S-CODERS Custom ${activeTab === 'app' ? 'Mobile App' : activeTab === 'website' ? 'Next.js Website' : 'Single Webpage'}`;
    let finalProjectUid = '';

    try {
      const apiRes = await fetch('/api/registrations/register-and-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'service',
          itemId: `proj-${activeTab}`,
          itemTitle: projectTitle,
          clientName: clientName.trim(),
          clientEmail: email.trim().toLowerCase(),
          idempotencyKey: `svc-proj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          metadata: {
            requirements,
            budget: budget || 'Not Specified',
            timeline: timeline || 'Not Specified'
          },
          actionUrl: buildPublicShareUrl('/?view=services')
        })
      });
      const apiData = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok || !apiData?.success || !apiData?.uid) {
        setKeyError(apiData?.error || 'Could not save project inquiry to database. Please try again.');
        return;
      }
      finalProjectUid = String(apiData.uid).trim().toUpperCase();
      DatabaseEngine.hydrateVerifiedRecord(apiData.record, apiData.hydrated);
    } catch (err: any) {
      setKeyError(err?.message || 'Unable to reach registration server. Please try again.');
      return;
    }

    const newEnquiry: ServiceEnquiry = {
      id: finalProjectUid,
      category: activeTab,
      clientName,
      email,
      requirements,
      budget: budget || 'Not Specified',
      timeline: timeline || 'Not Specified',
      timestamp: new Date().toLocaleDateString(),
    };

    const updated = [newEnquiry, ...savedEnquiries];
    setSavedEnquiries(updated);
    localStorage.setItem('scoders_enquiries', JSON.stringify(updated));

    // Save in DatabaseEngine Enquiry table
    try {
      const dbEnquiry: EnquiryItem = {
        id: finalProjectUid,
        name: clientName,
        email: email,
        phone: '+91 99999 00000',
        subject: `Project Enquiry: ${projectTitle} [${finalProjectUid}]`,
        message: requirements,
        timestamp: new Date().toISOString(),
        replyStatus: 'Pending',
        replyMessage: null,
        replyDate: null
      };
      const currentEnquiries = DatabaseEngine.getEnquiries();
      DatabaseEngine.saveEnquiries([dbEnquiry, ...currentEnquiries]);
    } catch (dbErr) {
      console.error("Database Engine Enquiry Save Error:", dbErr);
    }

    setFormSubmitted(true);
  };

  // Service Keys generators & verifiers
  const handleRegisterService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeringService || !regName || !regEmail || !regRequirements || serviceSubmitting) return;

    setServiceSubmitting(true);
    setKeyError(null);

    try {
      const cleanEmail = regEmail.trim().toLowerCase();
      const cleanName = regName.trim();
      const cleanRole = regRole.trim() || 'Developer';

      const regRes = await fetch('/api/registrations/register-and-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'service',
          itemId: registeringService.id,
          itemTitle: registeringService.title,
          clientName: cleanName,
          clientEmail: cleanEmail,
          clientPhone: regPhone.trim() || currentUser?.phone || '',
          clientRole: cleanRole,
          idempotencyKey: `svc-reg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          metadata: {
            requirements: regRequirements,
            notes: regRequirements,
            budget: regBudget || 'TBD',
            timeline: regTimeline || 'TBD',
          },
          actionUrl: buildPublicShareUrl('/?view=services'),
        })
      });

      const regData = await regRes.json().catch(() => ({}));
      if (!regRes.ok || !regData?.success || !regData?.uid) {
        setKeyError(
          regData?.error || 'Could not save service registration to database. Please verify your details and try again.'
        );
        return;
      }

      const generatedKey = String(regData.uid).trim().toUpperCase();
      const validUntil: string | undefined = regData.validUntil || regData.record?.validUntil;
      const isDeduplicated = Boolean(regData.deduplicated);
      const emailDeliveryMode: string | undefined = regData.deliveryMode;
      const emailRealDelivered = Boolean(regData.realEmailDelivered);
      const emailDeliveryError: string | undefined = regData.emailError;
      const emailPreviewUrl: string | undefined = regData.previewUrl;

      // Sync client display profile cleanly without storing passwords locally
      if (!currentUser || currentUser.email?.toLowerCase() !== cleanEmail) {
        const syncedUser: AppUser = {
          uid: regData.clientAccount?.uid || `client-${Date.now()}`,
          name: regData.clientAccount?.name || cleanName,
          email: cleanEmail,
          role: 'client',
          company: regData.clientAccount?.company || cleanRole || 'Independent Client',
          phone: regPhone.trim() || regData.clientAccount?.phone || 'Not Specified',
          createdAt: regData.clientAccount?.createdAt || new Date().toISOString()
        };
        localStorage.setItem('scoders_user', JSON.stringify(syncedUser));
        setCurrentUser(syncedUser);
      }

      // Hydrate authoritative record, service registration, chat, and session unlock state
      DatabaseEngine.hydrateVerifiedRecord(regData.record, regData.hydrated);

      const mockChatId = regData.hydrated?.serviceRegistration?.chatId || regData.record?.chatId || `chat-svc-${generatedKey}`;
      const newKeys = {
        ...registeredKeys,
        [registeringService.id]: {
          key: generatedKey,
          name: cleanName,
          email: cleanEmail,
          phone: regPhone.trim() || regData.clientAccount?.phone || '',
          role: cleanRole,
          requirements: regRequirements,
          notes: regRequirements,
          budget: regBudget || 'TBD',
          timeline: regTimeline || 'TBD',
          chatId: mockChatId,
          timestamp: new Date().toLocaleString(),
        }
      };

      setRegisteredKeys(newKeys);
      localStorage.setItem('scoders_registered_services', JSON.stringify(newKeys));
      window.dispatchEvent(new Event('scoders_auth_change'));
      window.dispatchEvent(new Event('scoders_sessions_change'));

      setResendSvcStatus(null);
      setRegSuccessMeta({
        email: cleanEmail,
        validUntil,
        deduplicated: isDeduplicated,
        emailSent: Boolean(regData.emailSent),
        emailFrom: 'scoders82@gmail.com',
        deliveryMode: emailDeliveryMode,
        realEmailDelivered: emailRealDelivered,
        emailError: emailDeliveryError,
        previewUrl: emailPreviewUrl,
      });
      setRegSuccessKey(generatedKey);
    } catch (apiErr: any) {
      setKeyError(apiErr?.message || 'Unable to reach registration server. Please check your connection and try again.');
    } finally {
      setServiceSubmitting(false);
    }
  };

  const handleVerifyKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeringService || !inputtedKey.trim() || verifyingKey) return;

    const trimmed = inputtedKey.replace(/\s+/g, '').trim().toUpperCase();
    const serviceCode = registeringService.id.substring(0, 4).toUpperCase();
    const expectedPrefix = `BTD-SERV-${serviceCode}-`;

    setVerifyingKey(true);
    setKeyError(null);

    try {
      const verifyRes = await fetch('/api/registrations/verify-uid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: trimmed, section: 'service' }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));

      if (verifyRes.ok && verifyData?.valid && verifyData?.record) {
        const rec = verifyData.record;
        DatabaseEngine.hydrateVerifiedRecord(rec, verifyData.hydrated);

        const svcReg = verifyData.hydrated?.serviceRegistration;
        const restoredName = svcReg?.clientProfile?.name || rec.clientName || currentUser?.name || 'Registered Client';
        const restoredEmail = (svcReg?.clientProfile?.email || rec.clientEmail || currentUser?.email || '').toLowerCase();
        const restoredPhone = svcReg?.clientProfile?.phone || rec.clientPhone || verifyData.clientAccount?.phone || '';
        const restoredRole = svcReg?.clientProfile?.company || rec.clientRole || 'Client Partner';
        const restoredReq = svcReg?.projectRequirements || rec.metadata?.requirements || '';
        const restoredNotes = svcReg?.notes || rec.metadata?.notes || restoredReq || '';
        const restoredBudget = svcReg?.budget || rec.metadata?.budget || 'TBD';
        const restoredTimeline = svcReg?.timeline || rec.metadata?.timeline || 'TBD';
        const restoredChatId = svcReg?.chatId || rec.chatId || `chat-svc-${trimmed}`;
        const matchedCatalogService = services.find(s => s.id === rec.itemId) || registeringService;
        const targetServiceId = matchedCatalogService.id;

        if (!currentUser && restoredEmail) {
          const restoredUser: AppUser = {
            uid: verifyData.clientAccount?.uid || `client-${Date.now()}`,
            name: verifyData.clientAccount?.name || restoredName,
            email: restoredEmail,
            role: 'client',
            company: verifyData.clientAccount?.company || restoredRole,
            phone: restoredPhone || 'Not Specified',
            createdAt: verifyData.clientAccount?.createdAt || new Date().toISOString(),
          };
          localStorage.setItem('scoders_user', JSON.stringify(restoredUser));
          setCurrentUser(restoredUser);
        }

        const newKeys = {
          ...registeredKeys,
          [targetServiceId]: {
            key: trimmed,
            name: restoredName,
            email: restoredEmail,
            phone: restoredPhone,
            role: restoredRole,
            requirements: restoredReq,
            notes: restoredNotes,
            budget: restoredBudget,
            timeline: restoredTimeline,
            chatId: restoredChatId,
            purpose: 'Unlocked via verified license key',
            timestamp: new Date().toLocaleString(),
          }
        };
        setRegisteredKeys(newKeys);
        localStorage.setItem('scoders_registered_services', JSON.stringify(newKeys));
        window.dispatchEvent(new Event('scoders_auth_change'));
        window.dispatchEvent(new Event('scoders_sessions_change'));

        setRegisteringService(null);
        setInputtedKey('');
        setKeyError(null);
        launchServiceWorkspace(matchedCatalogService, trimmed);
        return;
      }

      if (verifyRes.status === 403 || verifyRes.status === 410) {
        setKeyError(verifyData?.error || 'This registration code is no longer active.');
        return;
      }

      // Check local database only if matching record exists locally
      const serviceRegs = DatabaseEngine.getServiceRegistrations();
      const existingReg = serviceRegs.find(r => r.uniqueKey?.replace(/\s+/g, '').trim().toUpperCase() === trimmed);
      const allChats = DatabaseEngine.getChats();
      const existingChat = allChats.find(c => c.uniqueAccessKey?.replace(/\s+/g, '').trim().toUpperCase() === trimmed || c.id?.toUpperCase().includes(trimmed));

      if (existingReg || existingChat) {
        DatabaseEngine.addSessionUnlockedUid(trimmed);
        const restoredName = existingReg?.clientProfile?.name || existingChat?.clientName || currentUser?.name || 'Registered Client';
        const restoredEmail = (existingReg?.clientProfile?.email || existingChat?.clientEmail || currentUser?.email || '').toLowerCase();
        const restoredPhone = existingReg?.clientProfile?.phone || '';
        const restoredRole = existingReg?.clientProfile?.company || existingReg?.projectRequirements || 'Client Partner';
        const restoredBudget = existingReg?.budget || 'TBD';
        const restoredTimeline = existingReg?.timeline || 'TBD';
        const restoredChatId = existingReg?.chatId || existingChat?.id || `chat-svc-${trimmed}`;
        const matchedCatalogService = services.find(s => s.id === existingReg?.serviceId) || registeringService;
        const targetServiceId = matchedCatalogService.id;

        const newKeys = {
          ...registeredKeys,
          [targetServiceId]: {
            key: trimmed,
            name: restoredName,
            email: restoredEmail,
            phone: restoredPhone,
            role: restoredRole,
            requirements: existingReg?.projectRequirements || '',
            notes: existingReg?.notes || existingReg?.projectRequirements || '',
            budget: restoredBudget,
            timeline: restoredTimeline,
            chatId: restoredChatId,
            purpose: 'Unlocked via verified license key',
            timestamp: new Date().toLocaleString(),
          }
        };
        setRegisteredKeys(newKeys);
        localStorage.setItem('scoders_registered_services', JSON.stringify(newKeys));
        window.dispatchEvent(new Event('scoders_sessions_change'));
        setRegisteringService(null);
        setInputtedKey('');
        setKeyError(null);
        launchServiceWorkspace(matchedCatalogService, trimmed);
        return;
      }

      setKeyError(
        verifyData?.error ||
          `No active service registration found for code "${trimmed}". Expected format like ${expectedPrefix}XXXX-XXXX or recover via email.`
      );
    } catch {
      // Offline fallback strictly requires a matching stored record
      const serviceRegs = DatabaseEngine.getServiceRegistrations();
      const existingReg = serviceRegs.find(r => r.uniqueKey?.replace(/\s+/g, '').trim().toUpperCase() === trimmed);
      const allChats = DatabaseEngine.getChats();
      const existingChat = allChats.find(c => c.uniqueAccessKey?.replace(/\s+/g, '').trim().toUpperCase() === trimmed || c.id?.toUpperCase().includes(trimmed));

      if (existingReg || existingChat) {
        DatabaseEngine.addSessionUnlockedUid(trimmed);
        const restoredName = existingReg?.clientProfile?.name || existingChat?.clientName || currentUser?.name || 'Registered Client';
        const restoredEmail = (existingReg?.clientProfile?.email || existingChat?.clientEmail || currentUser?.email || '').toLowerCase();
        const restoredPhone = existingReg?.clientProfile?.phone || '';
        const restoredRole = existingReg?.clientProfile?.company || existingReg?.projectRequirements || 'Client Partner';
        const restoredBudget = existingReg?.budget || 'TBD';
        const restoredTimeline = existingReg?.timeline || 'TBD';
        const restoredChatId = existingReg?.chatId || existingChat?.id || `chat-svc-${trimmed}`;
        const matchedCatalogService = services.find(s => s.id === existingReg?.serviceId) || registeringService;
        const targetServiceId = matchedCatalogService.id;

        const newKeys = {
          ...registeredKeys,
          [targetServiceId]: {
            key: trimmed,
            name: restoredName,
            email: restoredEmail,
            phone: restoredPhone,
            role: restoredRole,
            requirements: existingReg?.projectRequirements || '',
            notes: existingReg?.notes || existingReg?.projectRequirements || '',
            budget: restoredBudget,
            timeline: restoredTimeline,
            chatId: restoredChatId,
            purpose: 'Unlocked via verified license key',
            timestamp: new Date().toLocaleString(),
          }
        };
        setRegisteredKeys(newKeys);
        localStorage.setItem('scoders_registered_services', JSON.stringify(newKeys));
        setRegisteringService(null);
        setInputtedKey('');
        setKeyError(null);
        launchServiceWorkspace(matchedCatalogService, trimmed);
      } else {
        setKeyError(`Unable to verify key "${trimmed}". Please check your internet connection or recover via email.`);
      }
    } finally {
      setVerifyingKey(false);
    }
  };

  const handleVerifyQrServicePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeringService) return;
    const cleanUtr = qrPayUtr.trim();

    if (cleanUtr.length < 8) {
      setQrPayError('Please enter a valid 12-digit UPI Reference / UTR Number from your banking app.');
      return;
    }

    const payerName = regName.trim() || currentUser?.name || 'Verified Client';
    const payerEmail = (regEmail.trim() || currentUser?.email || '').trim().toLowerCase();
    if (!payerEmail || !payerEmail.includes('@')) {
      setQrPayError('Please enter a valid email address in the form before confirming payment.');
      return;
    }

    setQrPayError(null);
    setQrPayVerifying(true);

    try {
      const regRes = await fetch('/api/registrations/register-and-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'service',
          itemId: registeringService.id,
          itemTitle: registeringService.title,
          clientName: payerName,
          clientEmail: payerEmail,
          clientPhone: regPhone.trim() || (currentUser?.phone !== 'Not Specified' ? currentUser?.phone : '') || '',
          clientRole: regRole || 'Client Developer',
          amount: qrPayAmount,
          paymentStatus: 'VERIFIED',
          paymentId: `UPI_UTR_${cleanUtr}`,
          idempotencyKey: `svc-qr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          metadata: {
            requirements: regRequirements || 'Advance Booking Paid via Bank of Baroda UPI QR',
            notes: regRequirements || 'Advance Booking Paid via Bank of Baroda UPI QR',
            budget: `Paid ₹${qrPayAmount.toLocaleString()}`,
            timeline: regTimeline || 'Active Workflow',
          },
          actionUrl: buildPublicShareUrl('/?view=services'),
        })
      });

      const regData = await regRes.json().catch(() => ({}));
      if (!regRes.ok || !regData?.success || !regData?.uid) {
        setQrPayVerifying(false);
        setQrPayError(regData?.error || 'Could not save service payment registration to database. Please try again.');
        return;
      }

      const generatedKey = String(regData.uid).trim().toUpperCase();
      const validUntil: string | undefined = regData.validUntil || regData.record?.validUntil;
      const emailDeliveryMode: string | undefined = regData.deliveryMode;
      const emailRealDelivered = Boolean(regData.realEmailDelivered);
      const emailDeliveryError: string | undefined = regData.emailError;
      const emailPreviewUrl: string | undefined = regData.previewUrl;

      if (!currentUser || currentUser.email?.toLowerCase() !== payerEmail) {
        const syncedUser: AppUser = {
          uid: regData.clientAccount?.uid || `client-${Date.now()}`,
          name: regData.clientAccount?.name || payerName,
          email: payerEmail,
          role: 'client',
          company: regData.clientAccount?.company || regRole || 'Client Developer',
          phone: regPhone.trim() || regData.clientAccount?.phone || 'Not Specified',
          createdAt: regData.clientAccount?.createdAt || new Date().toISOString(),
        };
        localStorage.setItem('scoders_user', JSON.stringify(syncedUser));
        setCurrentUser(syncedUser);
      }

      DatabaseEngine.hydrateVerifiedRecord(regData.record, regData.hydrated);

      const mockChatId = regData.hydrated?.serviceRegistration?.chatId || regData.record?.chatId || `chat-svc-${generatedKey}`;
      const newKeys = {
        ...registeredKeys,
        [registeringService.id]: {
          key: generatedKey,
          name: payerName,
          email: payerEmail,
          phone: regPhone.trim() || regData.clientAccount?.phone || '',
          role: regRole || 'Client Developer',
          requirements: regRequirements || 'Advance Booking Paid via Bank of Baroda UPI QR',
          notes: regRequirements || 'Advance Booking Paid via Bank of Baroda UPI QR',
          budget: `Paid ₹${qrPayAmount.toLocaleString()}`,
          timeline: regTimeline || 'Active Workflow',
          chatId: mockChatId,
          timestamp: new Date().toLocaleString(),
        }
      };

      setRegisteredKeys(newKeys);
      localStorage.setItem('scoders_registered_services', JSON.stringify(newKeys));
      window.dispatchEvent(new Event('scoders_auth_change'));
      window.dispatchEvent(new Event('scoders_sessions_change'));

      setQrPayVerifying(false);
      setResendSvcStatus(null);
      setRegSuccessMeta({
        email: payerEmail,
        validUntil,
        deduplicated: Boolean(regData.deduplicated),
        emailSent: Boolean(regData.emailSent),
        emailFrom: 'scoders82@gmail.com',
        deliveryMode: emailDeliveryMode,
        realEmailDelivered: emailRealDelivered,
        emailError: emailDeliveryError,
        previewUrl: emailPreviewUrl,
      });
      setRegSuccessKey(generatedKey);
    } catch (err: any) {
      setQrPayVerifying(false);
      setQrPayError(err?.message || 'Failed to verify transaction with server. Please try again.');
    }
  };

  const handleRemoveKey = (serviceId: string) => {
    const updated = { ...registeredKeys };
    delete updated[serviceId];
    setRegisteredKeys(updated);
    localStorage.setItem('scoders_registered_services', JSON.stringify(updated));
  };

  const handleCopyKey = (keyText: string) => {
    navigator.clipboard.writeText(keyText);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  // Icon mapper helper
  const getIcon = (name: string, sizeClass = "w-6 h-6") => {
    switch (name) {
      case 'BrainCircuit': return <BrainCircuit className={`${sizeClass} text-brand-teal`} />;
      case 'Smartphone': return <Smartphone className={`${sizeClass} text-brand-teal`} />;
      case 'Globe': return <Globe className={`${sizeClass} text-brand-teal`} />;
      case 'Cpu': return <Cpu className={`${sizeClass} text-brand-teal`} />;
      case 'Palette': return <Palette className={`${sizeClass} text-brand-teal`} />;
      case 'Users': return <Users className={`${sizeClass} text-brand-teal`} />;
      default: return <Sparkles className={`${sizeClass} text-brand-teal`} />;
    }
  };

  return (
    <section id="services" className="py-24 bg-brand-dark/95 relative overflow-hidden">
      {/* Visual glowing backgrounds */}
      <div className="absolute top-1/4 left-1/2 w-[400px] h-[400px] ambient-glow rounded-full -translate-x-1/2 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-teal/10 border border-brand-teal/20 text-brand-teal text-xs font-mono mb-4">
            <Cpu className="w-3.5 h-3.5" />
            <span>OUR OFFERINGS</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-display font-extrabold text-white tracking-tight mb-6">
            Elite Capabilities, <span className="text-brand-teal">Custom Engineered</span>
          </h2>
          <p className="text-gray-400 font-sans font-light text-base sm:text-lg">
            S-CODERS • Bharat Tech Developers translates complex software architectures and agent logic into elegant commercial assets. Explore our solutions.
          </p>
        </div>

        {cancelNotice && (
          <div className="max-w-3xl mx-auto mb-8 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-200 text-xs sm:text-sm font-mono flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-red-400 shrink-0" />
              <span>{cancelNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setCancelNotice(null)}
              className="p-1 text-red-300 hover:text-white cursor-pointer"
              title="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* OFFICIAL S-CODERS SERVICE WHATSAPP COMMUNITY & SUPPORT HUB */}
        <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-brand-teal/30 bg-[#060a16]/90 shadow-2xl mb-16 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-brand-teal/10 blur-3xl rounded-full pointer-events-none" />
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#25D366]/10 border border-[#25D366]/30 text-[#25D366] text-xs font-mono font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#25D366] animate-ping" />
                Official Service Community Channel
              </div>
              <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-white">
                Join the S-CODERS Service WhatsApp Group
              </h3>
              <p className="text-gray-300 font-sans text-sm sm:text-base leading-relaxed">
                Connect directly with our engineering team and developer community. Get live project announcements, technical consultations, architecture dispatches, and priority development support.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono text-gray-400">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-white">
                  <span className="text-[#25D366]">✓</span> 24/7 Service Support
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-white">
                  <span className="text-[#25D366]">✓</span> Live Architecture Updates
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 rounded-lg text-white">
                  <span className="text-[#25D366]">✓</span> Direct Project Discussion
                </span>
              </div>
            </div>

            {/* Official Service WhatsApp Group Button */}
            <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <a
                href="https://chat.whatsapp.com/CgksCDeW7LnINcEvGwn7kK"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  try {
                    window.open("https://chat.whatsapp.com/CgksCDeW7LnINcEvGwn7kK", "_blank", "noopener,noreferrer");
                  } catch {
                    // Fallback to anchor default
                  }
                }}
                className="px-8 py-4 bg-[#25D366] hover:bg-emerald-400 text-[#0c0d14] font-mono font-bold text-sm uppercase tracking-wider rounded-2xl transition-all shadow-xl shadow-[#25D366]/25 flex items-center justify-center gap-3 cursor-pointer active:scale-95"
              >
                <Users className="w-5 h-5" />
                <span>Join Service WhatsApp Group</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        {/* General Services Overview Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-24">
          {services.map((service) => {
            const currentPrice = service.price ?? 10000;
            const isEditing = editingServiceId === service.id;
            const registration = registeredKeys[service.id];
            const isUnlocked = !!registration;

            return (
              <motion.div
                key={service.id}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className={`glass-panel p-8 rounded-3xl border transition-all duration-300 flex flex-col justify-between group relative overflow-hidden ${
                  isUnlocked 
                    ? 'border-brand-teal/30 shadow-lg shadow-brand-teal/5 bg-brand-card/70' 
                    : 'border-white/5 hover:border-brand-teal/25'
                }`}
              >
                {/* Glowing status line */}
                {isUnlocked && (
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-brand-teal via-cyan-400 to-transparent" />
                )}

                <div>
                  <div className="flex justify-between items-start mb-6">
                    <div className="p-3 bg-brand-teal/5 rounded-2xl border border-white/5 group-hover:border-brand-teal/20 w-fit transition-all duration-300">
                      {getIcon(service.icon)}
                    </div>

                    {/* Dynamic Pricing Displays / Actions */}
                    <div className="text-right">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5 bg-brand-dark/90 p-1.5 rounded-lg border border-brand-teal/30">
                          <span className="text-brand-teal text-xs font-mono font-bold">₹</span>
                          <input
                            type="number"
                            value={tempPrice}
                            onChange={(e) => setTempPrice(Number(e.target.value))}
                            className="w-20 bg-transparent text-white focus:outline-none text-xs font-mono font-bold"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSavePrice(service.id)}
                            className="p-1 text-emerald-400 hover:text-emerald-300 rounded cursor-pointer"
                            title="Save"
                          >
                            <Save className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingServiceId(null)}
                            className="p-1 text-red-400 hover:text-red-300 rounded cursor-pointer"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">Est. Budget</span>
                          <span className="text-brand-teal text-base font-mono font-bold">
                            ₹{currentPrice.toLocaleString()}
                          </span>
                          {isAdmin && (
                            <button
                              onClick={() => {
                                setEditingServiceId(service.id);
                                setTempPrice(currentPrice);
                              }}
                              className="mt-1 flex items-center gap-1 text-[10px] text-gray-400 hover:text-white bg-white/5 hover:bg-brand-teal/20 px-2 py-1 rounded transition-all cursor-pointer font-mono"
                            >
                              <Edit2 className="w-2.5 h-2.5" />
                              Edit Price
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-display font-bold text-xl text-white group-hover:text-brand-teal transition-colors">
                      {service.title}
                    </h3>
                    {isUnlocked ? (
                      <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-brand-teal/10 border border-brand-teal/20 text-[9px] font-mono text-brand-teal tracking-wide animate-pulse uppercase font-bold">
                        <Check className="w-2.5 h-2.5" />
                        Active
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/20 text-[9px] font-mono text-amber-400 tracking-wide uppercase font-bold">
                        <Lock className="w-2.5 h-2.5" />
                        Locked
                      </span>
                    )}
                  </div>

                  <p className="text-gray-400 font-sans text-sm font-light leading-relaxed mb-6">
                    {service.description}
                  </p>

                  {/* Tech tags */}
                  <div className="flex flex-wrap gap-1.5 mb-6">
                    {service.technologies.map((tech, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 bg-white/5 rounded text-[10px] font-mono text-gray-400"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Keychain display and main Action trigger */}
                <div className="space-y-4 pt-4 border-t border-white/5">
                  {isUnlocked ? (
                    <div className="space-y-3">
                      <div className="bg-brand-dark/80 rounded-xl p-3 border border-brand-teal/15 flex items-center justify-between text-xs font-mono">
                        <div className="overflow-hidden mr-2">
                          <p className="text-[9px] text-gray-500 uppercase font-bold tracking-widest">Access Keychain</p>
                          <p className="text-brand-teal font-extrabold truncate select-all">{registration.key}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleCopyKey(registration.key)}
                            className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white transition-all cursor-pointer"
                            title="Copy Key"
                          >
                            {copiedKey ? <Check className="w-3.5 h-3.5 text-brand-teal" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          {/* Revocation strictly controlled by Admin, not client */}
                          {isAdmin && (
                            <button
                              onClick={() => {
                                if (confirm(`[ADMIN ONLY] Are you sure you want to revoke key for "${service.title}"? Clients will lose workspace access.`)) {
                                  handleRemoveKey(service.id);
                                }
                              }}
                              className="p-1.5 hover:bg-red-500/10 rounded text-red-400 hover:text-red-300 transition-all cursor-pointer"
                              title="Admin Control: Revoke Key"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => launchServiceWorkspace(service)}
                        className="w-full py-2.5 bg-brand-teal hover:bg-white text-brand-dark font-display font-bold text-xs uppercase tracking-wider rounded-xl transition-all duration-300 flex items-center justify-center gap-1.5 group cursor-pointer shadow-md shadow-brand-teal/10"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Launch Active Services
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectService) {
                            onSelectService(service.id);
                          } else {
                            setRegisteringService(service);
                            setModalMode('register');
                            setRegSuccessKey(null);
                            setRegSuccessMeta(null);
                            setResendSvcStatus(null);
                            setInputtedKey('');
                            setKeyError(null);
                          }
                        }}
                        className="w-full py-2 bg-white/5 hover:bg-brand-teal/10 text-gray-300 hover:text-brand-teal border border-white/10 hover:border-brand-teal/30 font-mono font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Key className="w-3.5 h-3.5" />
                        Register Again / New Key
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-gray-500 font-sans leading-relaxed italic">
                        🔒 Register for this service to obtain your dispatch key & run interactive agent simulators.
                      </p>
                      <button
                        onClick={() => {
                          if (onSelectService) {
                            onSelectService(service.id);
                          } else {
                            setRegisteringService(service);
                            setModalMode('register');
                            setRegSuccessKey(null);
                            setInputtedKey('');
                            setKeyError(null);
                          }
                        }}
                        className="w-full py-2.5 bg-white/5 hover:bg-brand-teal/10 text-gray-300 hover:text-brand-teal border border-white/10 hover:border-brand-teal/30 font-display font-bold text-xs uppercase tracking-wider rounded-xl transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Key className="w-3.5 h-3.5" />
                        Register & Get Access Key
                      </button>
                    </div>
                  )}

                  {/* Business value subtitle */}
                  <div className="text-[10px] text-gray-500 font-sans leading-relaxed italic border-t border-white/5 pt-3">
                    <strong className="text-gray-400 not-italic block font-mono text-[9px] uppercase tracking-widest mb-0.5">Value Accent</strong>
                    "{service.value}"
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Continuous Moving Animation Marquee for Options & Tech Stack */}
        <div className="mb-12">
          <MarqueeTicker />
        </div>

        {/* Interactive Case Showcase & Client Requirements Panel */}
        <div className="glass-panel p-8 sm:p-12 rounded-3xl border border-white/5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 ambient-coral-glow opacity-30 rounded-full translate-x-1/3 -translate-y-1/3 pointer-events-none" />
          
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-10">
              <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-white mb-2">
                Shipped Systems & Portfolio Showcase
              </h3>
              <p className="text-gray-400 text-sm font-sans font-light max-w-2xl mx-auto">
                Explore custom software systems engineered and delivered by S-CODERS • Bharat Tech Developers across mobile, web, and single-page architectures.
              </p>
            </div>

            {/* Animated Category Option Tabs with Smooth Motion Pill */}
            <div className="relative mb-12 flex justify-center">
              <div className="flex items-center gap-2 p-1.5 bg-black/60 border border-white/10 rounded-full backdrop-blur-xl max-w-full overflow-x-auto no-scrollbar shadow-2xl">
                {(['app', 'website', 'webpage'] as const).map((tab) => {
                  const isActive = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => handleTabChange(tab)}
                      className={`relative px-6 py-3 rounded-full text-xs sm:text-sm font-mono tracking-wider uppercase font-extrabold transition-all duration-300 flex items-center gap-2.5 cursor-pointer whitespace-nowrap z-10 ${
                        isActive
                          ? 'text-brand-dark'
                          : 'text-gray-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeServiceTabPill"
                          className="absolute inset-0 bg-brand-teal rounded-full shadow-lg shadow-brand-teal/30 z-0"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        />
                      )}
                      <span className={`relative z-10 w-2 h-2 rounded-full ${isActive ? 'bg-brand-dark animate-pulse' : 'bg-gray-500'}`} />
                      <span className="relative z-10">
                        {tab === 'app' ? 'Mobile Apps' : tab === 'website' ? 'Web Platforms' : 'Landing Pages'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Showcase projects list according to category tab */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              <AnimatePresence mode="wait">
                {categoryProjects.map((project) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.3 }}
                    className="bg-brand-dark/50 border border-white/5 hover:border-brand-teal/20 rounded-2xl overflow-hidden flex flex-col group transition-all duration-300 shadow-md"
                  >
                    <div className="h-48 overflow-hidden relative">
                      <img
                        src={project.image}
                        alt={project.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-brand-dark/90 via-transparent to-transparent opacity-80" />
                      <div className="absolute top-4 left-4 px-2.5 py-1 bg-brand-dark/80 backdrop-blur-md rounded border border-white/10 text-[9px] font-mono font-bold tracking-wider uppercase text-brand-teal">
                        SHIPPED
                      </div>
                    </div>

                    <div className="p-6 flex flex-col justify-between flex-grow">
                      <div>
                        <h4 className="font-display font-bold text-lg text-white mb-2 group-hover:text-brand-teal transition-colors">
                          {project.title}
                        </h4>
                        <p className="text-gray-400 text-xs font-sans font-light leading-relaxed mb-4">
                          {project.description}
                        </p>
                        
                        {/* Highlights checklist */}
                        <ul className="space-y-1.5 mb-6">
                          {project.highlights.map((highlight, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-[11px] text-gray-300 font-sans">
                              <CheckCircle className="w-3.5 h-3.5 text-brand-teal shrink-0 mt-0.5" />
                              <span>{highlight}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Tech badges */}
                      <div className="flex flex-wrap gap-1.5 pt-4 border-t border-white/5">
                        {project.technologies.map((tech, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 bg-brand-card rounded text-[10px] font-mono text-gray-400 border border-white/5"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Feedback section replacing the redundant bottom app registration form */}
            <div className="bg-brand-dark/40 border border-white/5 rounded-2xl p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-brand-teal/10 rounded-xl text-brand-teal border border-brand-teal/20">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-lg text-white">
                    Client Feedback & Service Reviews
                  </h4>
                  <p className="text-gray-500 text-xs font-sans">
                    Verified testimonials and reviews from clients and partners using S-CODERS services.
                  </p>
                </div>
              </div>

              {/* List of existing service reviews */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <AnimatePresence mode="popLayout">
                  {feedbacks.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="col-span-2 text-center py-8 bg-white/5 border border-white/5 rounded-2xl"
                    >
                      <p className="text-gray-500 text-sm font-sans font-light">
                        No service feedback logged yet. Be the first client to share your project experience!
                      </p>
                    </motion.div>
                  ) : (
                    feedbacks.map((fb: any) => (
                      <motion.div
                        key={fb.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-brand-dark/60 border border-white/5 p-5 rounded-2xl flex flex-col justify-between"
                      >
                        <div>
                          {/* Rating stars display */}
                          <div className="flex gap-1 text-brand-teal mb-2.5">
                            {Array.from({ length: fb.rating || 5 }).map((_, i) => (
                              <Star key={i} className="w-3.5 h-3.5 fill-current" />
                            ))}
                          </div>
                          <p className="text-gray-300 text-xs sm:text-sm font-sans font-light italic leading-relaxed mb-4">
                            "{fb.review}"
                          </p>
                        </div>

                        {/* Author Details */}
                        <div className="flex items-center gap-3 pt-3 border-t border-white/5">
                          <div className="w-8 h-8 rounded-full bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal text-xs font-bold font-mono">
                            {(fb.clientName || 'C').charAt(0)}
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-white">{fb.clientName}</div>
                            <div className="text-[10px] font-mono text-gray-500">{fb.registrationId || 'Verified Client'}</div>
                          </div>
                          <span className="text-[10px] font-mono text-gray-600 ml-auto">{fb.submissionDate}</span>
                        </div>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>

              {/* Feedback Form */}
              <div className="bg-brand-dark/60 border border-white/5 rounded-xl p-5 sm:p-6">
                <h5 className="font-display font-bold text-sm sm:text-base text-white mb-1">
                  Have you worked with S-CODERS? Share Your Feedback!
                </h5>
                <p className="text-gray-400 text-xs font-sans mb-5">
                  Your feedback helps us continuously elevate our AI, Web, and Mobile software engineering standards.
                </p>

                <form onSubmit={handlePostServiceFeedback} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-1">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={feedAuthorName}
                        onChange={(e) => setFeedAuthorName(e.target.value)}
                        placeholder="e.g. Rahul Sharma or Company Name"
                        className="w-full bg-brand-dark/80 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-1">
                        Role / Designation *
                      </label>
                      <input
                        type="text"
                        required
                        value={feedRole}
                        onChange={(e) => setFeedRole(e.target.value)}
                        placeholder="e.g. Client Partner / Product Owner"
                        className="w-full bg-brand-dark/80 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-1">
                      Rating out of 5 Stars *
                    </label>
                    <div className="flex gap-1 py-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFeedRating(star)}
                          className={`p-1 hover:scale-110 transition-all cursor-pointer ${
                            feedRating >= star ? 'text-brand-teal' : 'text-gray-700'
                          }`}
                        >
                          <Star className="w-5 h-5 fill-current" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-1">
                      Describe Your Service Feedback / Experience *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={feedContent}
                      onChange={(e) => setFeedContent(e.target.value)}
                      placeholder="Share details about the service delivered by S-CODERS (e.g. AI Agent, Mobile App, Website performance, communication)..."
                      className="w-full bg-brand-dark/80 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-colors resize-none"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-brand-teal hover:bg-white text-brand-dark font-bold rounded-lg transition-colors text-xs uppercase tracking-wider font-mono flex items-center gap-1.5 cursor-pointer"
                    >
                      Send Service Testimonial
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>

                {feedSubmitSuccess && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-4 p-3 bg-brand-teal/10 rounded-lg border border-brand-teal/20 text-xs text-brand-teal text-center font-semibold"
                  >
                    Feedback submitted successfully! Thank you for reviewing S-CODERS services.
                  </motion.div>
                )}
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* --- SERVICE REGISTRATION MODAL --- */}
      <AnimatePresence>
        {registeringService && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (!serviceSubmitting) {
                  setRegisteringService(null);
                  setRegSuccessKey(null);
                  setRegSuccessMeta(null);
                  setResendSvcStatus(null);
                  setKeyError(null);
                }
              }}
              className="absolute inset-0 bg-brand-dark/85 backdrop-blur-md"
            />

            {/* Modal Body - Expanded comfortable layout */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl sm:max-w-3xl max-h-[90vh] bg-brand-card border border-brand-teal/20 rounded-3xl p-6 sm:p-8 shadow-2xl relative z-10 overflow-hidden flex flex-col"
            >
              {/* Background accent glow */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-brand-teal/5 blur-3xl rounded-full pointer-events-none" />

              {/* Sticky Header */}
              <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-brand-teal/10 rounded-xl border border-brand-teal/20 text-brand-teal">
                    <Key className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-brand-teal uppercase tracking-widest font-bold block">Access Portal</span>
                    <h3 className="font-display font-black text-base sm:text-lg text-white leading-tight">Unlock {registeringService.title}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={serviceSubmitting}
                  onClick={() => {
                    if (serviceSubmitting) return;
                    setRegisteringService(null);
                    setRegSuccessKey(null);
                    setRegSuccessMeta(null);
                    setResendSvcStatus(null);
                    setKeyError(null);
                    setInputtedKey('');
                  }}
                  className="p-2 hover:bg-white/5 rounded-full text-gray-400 hover:text-white transition-colors cursor-pointer shrink-0 relative z-20 disabled:opacity-40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Body Content */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-4 scrollbar-thin scrollbar-thumb-white/10">
                {regSuccessKey ? (
                  // SUCCESS STATE
                  <div className="text-center py-4 font-sans">
                    <div className="w-16 h-16 bg-brand-teal/10 border border-brand-teal/25 rounded-full flex items-center justify-center mx-auto mb-4 text-brand-teal">
                      <Sparkles className="w-8 h-8 animate-pulse" />
                    </div>
                    <h3 className="text-2xl font-display font-extrabold text-white mb-2">Access Granted!</h3>
                    <p className="text-gray-300 text-sm font-light max-w-lg mx-auto mb-6">
                      Your exclusive developer dispatch key for <strong className="text-white font-semibold">{registeringService.title}</strong> has been generated and activated.
                    </p>

                    <div
                      className={`rounded-2xl p-4 mb-4 max-w-xl mx-auto text-left flex items-start gap-3 border ${
                        regSuccessMeta?.realEmailDelivered
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : regSuccessMeta?.deliveryMode === 'failed'
                          ? 'bg-red-500/10 border-red-500/30'
                          : 'bg-blue-500/10 border-blue-500/30'
                      }`}
                    >
                      <Mail
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          regSuccessMeta?.realEmailDelivered
                            ? 'text-emerald-400'
                            : regSuccessMeta?.deliveryMode === 'failed'
                            ? 'text-red-400'
                            : 'text-blue-400'
                        }`}
                      />
                      <div className="text-xs space-y-1">
                        <p
                          className={`font-semibold ${
                            regSuccessMeta?.realEmailDelivered
                              ? 'text-emerald-200'
                              : regSuccessMeta?.deliveryMode === 'failed'
                              ? 'text-red-200'
                              : 'text-blue-200'
                          }`}
                        >
                          {regSuccessMeta?.deduplicated && regSuccessMeta?.emailSent === false && regSuccessMeta?.realEmailDelivered
                            ? '✓ Active Registration Restored — Email Already Sent via scoders82@gmail.com'
                            : regSuccessMeta?.realEmailDelivered
                            ? '✓ Sent Directly to Your Email Inbox via scoders82@gmail.com'
                            : regSuccessMeta?.deliveryMode === 'queued'
                            ? 'Dispatching Confirmation Email from scoders82@gmail.com...'
                            : regSuccessMeta?.deliveryMode === 'ethereal' || regSuccessMeta?.deliveryMode === 'simulated'
                            ? 'Email Prepared in SMTP Sandbox Mode (scoders82@gmail.com)'
                            : regSuccessMeta?.deliveryMode === 'failed'
                            ? 'Email Delivery Pending — Registered UID Saved'
                            : regSuccessMeta?.deduplicated && regSuccessMeta?.emailSent === false
                            ? 'Existing Registration Matched — Click Resend Below to Email Inbox'
                            : 'Confirmation Emailed from scoders82@gmail.com'}
                        </p>
                        <p className="text-gray-300 leading-relaxed">
                          Target inbox: <strong className="text-white">{regSuccessMeta?.email || regEmail}</strong> with your service name (<strong className="text-white">{registeringService.title}</strong>), Unique Registration Code (UID), and S-CODERS rules &amp; regulations.
                          {!regSuccessMeta?.realEmailDelivered && (regSuccessMeta?.deliveryMode === 'ethereal' || regSuccessMeta?.deliveryMode === 'simulated') && (
                            <span className="block text-[11px] text-amber-300 mt-1.5 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5">
                              Live Gmail inbox delivery activates automatically once GMAIL_APP_PASSWORD is set in server Environment Secrets. Use the preview link below to inspect your email.
                            </span>
                          )}
                          {regSuccessMeta?.deliveryMode === 'failed' && regSuccessMeta?.emailError && (
                            <span className="block text-[11px] text-red-300 mt-1">
                              Mail delivery error: {regSuccessMeta.emailError}
                            </span>
                          )}
                          {regSuccessMeta?.validUntil && (
                            <span className="block text-[10px] font-mono text-emerald-300 mt-1">
                              Valid until: {new Date(regSuccessMeta.validUntil).toLocaleDateString()}
                            </span>
                          )}
                          {regSuccessMeta?.deliveryMode === 'ethereal' && regSuccessMeta?.previewUrl && (
                            <a
                              href={regSuccessMeta.previewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-mono text-brand-teal hover:text-white underline mt-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Open Test Email Preview (SMTP sandbox)</span>
                            </a>
                          )}
                          <div className="pt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={resendingSvcEmail}
                              onClick={async () => {
                                if (!regSuccessKey || resendingSvcEmail) return;
                                setResendingSvcEmail(true);
                                setResendSvcStatus(null);
                                try {
                                  const r = await fetch('/api/registrations/resend-email', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      uid: regSuccessKey,
                                      email: regSuccessMeta?.email || regEmail,
                                    }),
                                  });
                                  const d = await r.json().catch(() => ({}));
                                  const delivered = Boolean(r.ok && d?.success && d?.realEmailDelivered === true);
                                  setRegSuccessMeta((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          emailSent: delivered,
                                          realEmailDelivered: delivered,
                                          deliveryMode: d?.deliveryMode || (delivered ? 'smtp' : 'failed'),
                                          emailError: delivered ? undefined : (d?.error || 'Email delivery failed.'),
                                          previewUrl: d?.previewUrl || prev.previewUrl,
                                        }
                                      : prev
                                  );
                                  if (!delivered) {
                                    setResendSvcStatus({
                                      ok: false,
                                      msg: d?.error || 'Could not deliver confirmation email to your inbox. Please try again.',
                                    });
                                  } else {
                                    setResendSvcStatus({
                                      ok: true,
                                      msg: `Delivered to ${d.to || regSuccessMeta?.email || regEmail} from scoders82@gmail.com!`,
                                    });
                                  }
                                } catch {
                                  setResendSvcStatus({ ok: false, msg: 'Network error while resending.' });
                                } finally {
                                  setResendingSvcEmail(false);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-mono font-bold text-white disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <span>{resendingSvcEmail ? 'Sending Email...' : 'Resend Confirmation Email to Inbox'}</span>
                            </button>
                            {resendSvcStatus && (
                              <span className={`text-[11px] font-mono ${resendSvcStatus.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                                {resendSvcStatus.msg}
                              </span>
                            )}
                          </div>
                        </p>
                      </div>
                    </div>

                    {/* Exact Notice Above Unique License Key */}
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 sm:p-6 mb-6 text-left max-w-xl mx-auto space-y-3.5 shadow-lg">
                      <div className="flex items-center gap-2.5 text-amber-300 font-display font-extrabold text-sm sm:text-base">
                        <span className="text-lg">⚠️</span>
                        <span>IMPORTANT: Keep Your Unique Registration Code Safe</span>
                      </div>
                      <p className="text-gray-200 text-xs sm:text-sm font-sans leading-relaxed">
                        Please save your unique code safely — it is required for future website access and reopening your dedicated service workspace without re-registering.
                      </p>
                      <div className="pt-2 text-amber-200 text-xs sm:text-sm font-sans flex items-start gap-2.5 bg-amber-500/15 p-3.5 rounded-xl border border-amber-500/25">
                        <span className="text-base shrink-0">🔐</span>
                        <span className="leading-relaxed">
                          <strong>Client Responsibility Notice:</strong> Keeping this UID confidential and secure is your responsibility. If you lose it, recovering access will require additional email OTP verification.
                        </span>
                      </div>
                    </div>

                    {/* Unique License Key Display Box - Non-overlapping Responsive Card */}
                    <div className="bg-brand-dark/95 border border-brand-teal/30 rounded-2xl p-5 sm:p-6 mb-6 max-w-xl mx-auto shadow-xl space-y-3.5 text-left">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                        <span className="text-[11px] sm:text-xs font-mono text-gray-300 uppercase tracking-widest font-bold">
                          Your Unique License Key
                        </span>
                        <span className="text-[10px] font-mono text-brand-teal bg-brand-teal/10 px-2.5 py-0.5 rounded-full border border-brand-teal/20 font-bold">
                          ACTIVE
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-black/60 p-3.5 sm:p-4 rounded-xl border border-white/10">
                        <span className="font-mono text-base sm:text-lg md:text-xl font-black text-brand-teal select-all text-center sm:text-left tracking-wider break-all sm:break-normal py-1">
                          {regSuccessKey}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyKey(regSuccessKey)}
                          className="px-5 py-3 bg-brand-teal hover:bg-white text-brand-dark rounded-xl font-mono text-xs sm:text-sm font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-md active:scale-95"
                          title="Copy License Key to Clipboard"
                        >
                          {copiedKey ? <Check className="w-4 h-4 text-brand-dark" /> : <Copy className="w-4 h-4 text-brand-dark" />}
                          <span>{copiedKey ? 'Copied!' : 'Copy Key'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Direct Service WhatsApp Group Invitation */}
                    <div className="bg-[#25D366]/10 border border-[#25D366]/30 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#25D366] animate-pulse" />
                          <span className="text-[10px] font-mono text-[#25D366] uppercase font-bold tracking-wider">Official Service Community</span>
                        </div>
                        <p className="text-white text-xs sm:text-sm font-semibold">Join S-CODERS Service WhatsApp Group</p>
                        <p className="text-gray-400 text-[11px] font-sans">Connect with our engineering team for live architecture updates and 1-on-1 sprint coordination.</p>
                      </div>
                      <a
                        href="https://chat.whatsapp.com/CgksCDeW7LnINcEvGwn7kK"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          try {
                            window.open("https://chat.whatsapp.com/CgksCDeW7LnINcEvGwn7kK", "_blank", "noopener,noreferrer");
                          } catch {}
                        }}
                        className="px-4 py-2.5 bg-[#25D366] hover:bg-emerald-400 text-[#0c0d14] font-mono font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer shadow-md active:scale-95"
                      >
                        <Users className="w-4 h-4" />
                        <span>Join Group</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
                      <button
                        onClick={() => {
                          launchServiceWorkspace(registeringService, regSuccessKey || undefined);
                        }}
                        className="flex-1 py-4 bg-brand-teal hover:bg-white text-brand-dark font-display font-extrabold text-sm uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg shadow-brand-teal/20 active:scale-95"
                      >
                        Launch Workspace
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRegSuccessKey(null);
                          setRegSuccessMeta(null);
                          setResendSvcStatus(null);
                          setKeyError(null);
                          setModalMode('register');
                        }}
                        className="px-5 py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 font-bold text-xs font-mono uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                      >
                        Register Another
                      </button>
                      <button
                        onClick={() => setRegisteringService(null)}
                        className="px-6 py-4 bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-xs font-mono uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ) : (
                  // FORM STATE
                  <div>
                    {/* Toggle Modes */}
                    <div className="grid grid-cols-3 bg-brand-dark/50 p-1 rounded-xl mb-4 border border-white/5 relative z-20 gap-1">
                      <button
                        type="button"
                        onClick={() => { setModalMode('register'); setKeyError(null); setInputtedKey(''); }}
                        className={`py-2 text-[10px] sm:text-xs font-mono rounded-lg transition-all uppercase cursor-pointer relative z-20 ${
                          modalMode === 'register' ? 'bg-brand-teal text-brand-dark font-bold shadow' : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        Register Key
                      </button>
                      <button
                        type="button"
                        onClick={() => { setModalMode('enterKey'); setKeyError(null); setInputtedKey(''); }}
                        className={`py-2 text-[10px] sm:text-xs font-mono rounded-lg transition-all uppercase cursor-pointer relative z-20 ${
                          modalMode === 'enterKey' ? 'bg-brand-teal text-brand-dark font-bold shadow' : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        Enter Key
                      </button>
                      <button
                        type="button"
                        onClick={() => { setModalMode('recover'); setKeyError(null); }}
                        className={`py-2 text-[10px] sm:text-xs font-mono rounded-lg transition-all uppercase cursor-pointer relative z-20 ${
                          modalMode === 'recover' ? 'bg-brand-teal text-brand-dark font-bold shadow' : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        Recover UID
                      </button>
                    </div>

                    {modalMode === 'register' ? (
                      <form onSubmit={handleRegisterService} className="space-y-4">
                        {currentUser && (
                          <div className="bg-brand-teal/5 border border-brand-teal/20 rounded-xl p-3 text-xs text-brand-teal flex items-center gap-2 mb-2 font-mono">
                            <Check className="w-4 h-4 shrink-0" />
                            <span>Auto-authenticating with registered account.</span>
                          </div>
                        )}

                        <div>
                          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5">Full Name *</label>
                          <input
                            type="text"
                            required
                            value={regName}
                            onChange={(e) => setRegName(e.target.value)}
                            placeholder="e.g. Rahul Sharma"
                            className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5">Email Address *</label>
                          <input
                            type="email"
                            required
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="e.g. customer@btd-hq.in"
                            className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5">Mobile / WhatsApp Number</label>
                          <input
                            type="tel"
                            value={regPhone}
                            onChange={(e) => setRegPhone(e.target.value.replace(/[^\d+\-\s]/g, '').slice(0, 16))}
                            placeholder="e.g. +91 98765 43210"
                            className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5">Your Technical Role / College (or Organization) *</label>
                          <input
                            type="text"
                            required
                            value={regRole}
                            onChange={(e) => setRegRole(e.target.value)}
                            placeholder="e.g. Student, PESU / SDE-1, Swiggy"
                            className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5">Describe Your Requirements *</label>
                          <textarea
                            required
                            rows={2}
                            value={regRequirements}
                            onChange={(e) => setRegRequirements(e.target.value)}
                            placeholder="Please explain the details of the app, website or custom agent you want built."
                            className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all resize-none font-sans"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                          <div className="flex flex-col">
                            <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-wider mb-1.5 font-semibold">Approximate Budget *</label>
                            <input
                              type="text"
                              required
                              value={regBudget}
                              onChange={(e) => setRegBudget(e.target.value)}
                              placeholder="e.g. ₹50k - ₹1 Lakh"
                              className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all"
                            />
                          </div>
                          <div className="flex flex-col">
                            <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-wider mb-1.5 font-semibold">Target Timeline *</label>
                            <input
                              type="text"
                              required
                              value={regTimeline}
                              onChange={(e) => setRegTimeline(e.target.value)}
                              placeholder="e.g. 2-3 Weeks"
                              className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all"
                            />
                          </div>
                        </div>

                        {keyError && (
                          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300 text-xs font-mono">
                            {keyError}
                          </div>
                        )}

                        <div className="pt-2">
                          <button
                            type="submit"
                            disabled={serviceSubmitting}
                            className="w-full py-3 bg-brand-teal text-brand-dark font-display font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-white active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-brand-teal/10 disabled:opacity-50"
                          >
                            <Sparkles className="w-3.5 h-3.5 fill-current animate-pulse" />
                            {serviceSubmitting ? 'Generating UID & Sending Email...' : 'Generate Custom Access Key'}
                          </button>
                        </div>
                      </form>
                    ) : modalMode === 'enterKey' ? (
                      <form onSubmit={handleVerifyKey} className="space-y-4 font-sans">
                        <div>
                          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-widest mb-1.5">Enter Dispatch Key *</label>
                          <input
                            type="text"
                            required
                            value={inputtedKey}
                            onChange={(e) => {
                              setInputtedKey(e.target.value);
                              setKeyError(null);
                            }}
                            placeholder="Enter your key..."
                            className="w-full bg-brand-dark/50 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-brand-teal transition-all font-mono"
                          />
                        </div>

                        {keyError && (
                          <p className="text-red-400 text-xs font-mono">{keyError}</p>
                        )}

                        <div className="pt-2 space-y-2.5">
                          <button
                            type="submit"
                            disabled={verifyingKey}
                            className="w-full py-3 bg-brand-teal text-brand-dark font-display font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-white transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Key className="w-3.5 h-3.5" />
                            {verifyingKey ? 'Verifying Code...' : 'Verify & Sync Keychain'}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setModalMode('recover'); setKeyError(null); }}
                            className="w-full text-center text-[11px] font-mono text-brand-teal hover:underline cursor-pointer"
                          >
                            Lost your unique registration code? Recover via email verification →
                          </button>
                        </div>
                      </form>
                    ) : (
                      <UidRecoveryPanel
                        section="service"
                        defaultEmail={regEmail || currentUser?.email || ''}
                        onRecoveredKeySelect={(uid) => {
                          setInputtedKey(uid);
                          setModalMode('enterKey');
                          setKeyError(null);
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- ACTIVE SERVICE WORKSPACE (PLAYGROUND) OVERLAY MODAL --- */}
      <AnimatePresence>
        {activeWorkspaceService && (() => {
          const serviceId = activeWorkspaceService.id;
          const regInfo = registeredKeys[serviceId] || {
            key: 'ENTER-KEY-TO-VERIFY',
            name: currentUser?.name || 'Authorized Client',
            email: currentUser?.email || '',
          };

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-3 md:p-6">
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-brand-dark/95 backdrop-blur-lg"
              />

              {/* Workspace Layout Container - Extra Large & High Space Capacity */}
              <motion.div
                initial={{ scale: 0.98, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.98, opacity: 0, y: 10 }}
                className="relative w-full max-w-[1440px] h-[100dvh] sm:h-[94vh] sm:max-h-[96dvh] bg-[#020516] border-0 sm:border sm:border-white/10 sm:rounded-3xl overflow-hidden shadow-2xl relative z-10 flex flex-col"
              >
                {/* Visual Header - Compact & Responsive */}
                <div className="px-3.5 py-2.5 sm:px-6 sm:py-3.5 bg-brand-dark/90 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className="p-2 sm:p-2.5 bg-brand-teal/15 rounded-xl border border-brand-teal/30 text-brand-teal shrink-0">
                      {getIcon(activeWorkspaceService.icon, "w-4 h-4 sm:w-5 sm:h-5")}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] sm:text-[10px] font-mono text-brand-teal uppercase tracking-widest font-bold block truncate">
                        ACTIVE SERVICE CONSOLE
                      </span>
                      <h3 className="font-display font-extrabold text-sm sm:text-lg text-white leading-tight truncate">
                        {activeWorkspaceService.title} Workspace
                      </h3>
                    </div>
                  </div>

                  {/* Key and Info indicators */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyKey(regInfo.key)}
                      className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-1.5 flex items-center gap-1.5 text-xs font-mono text-brand-teal transition-all cursor-pointer"
                      title="Click to copy your unique license key"
                    >
                      <Shield className="w-3.5 h-3.5 text-brand-teal shrink-0" />
                      <span className="font-bold tracking-wide truncate max-w-[100px] sm:max-w-none">{regInfo.key}</span>
                      <Copy className="w-3 h-3 text-gray-400 ml-1 shrink-0 hidden sm:inline" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveWorkspaceService(null)}
                      className="p-1.5 sm:p-2 bg-white/5 hover:bg-white/15 rounded-xl text-gray-300 hover:text-white transition-colors cursor-pointer border border-white/10 flex items-center gap-1"
                      title="Close Console"
                    >
                      <X className="w-4 h-4 sm:w-5 sm:h-5" />
                      <span className="text-[11px] font-mono uppercase font-bold sm:hidden">Close</span>
                    </button>
                  </div>
                </div>

                {/* Main Content Area - Renders verified Contact Info & Next Steps + Project Space Dashboard */}
                <div className="flex-1 overflow-y-auto p-2 sm:p-5 md:p-6 bg-brand-dark/40 scrollbar-thin scrollbar-thumb-brand-teal/20 scrollbar-track-transparent space-y-5">
                  {/* Unlocked ONLY After Mandatory T&C Acceptance */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#071f26] via-[#0c1628] to-[#0a1020] border border-emerald-500/35 p-4 sm:p-6 shadow-xl space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-mono font-bold uppercase tracking-wider">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Terms &amp; Conditions Accepted — Contact Unlocked
                        </div>
                        <h4 className="text-base sm:text-lg font-display font-extrabold text-white">
                          Official S-CODERS Team Contact &amp; Next Steps
                        </h4>
                        <p className="text-xs text-gray-300">
                          Connect with our team below to discuss your project requirements, confirm your quotation, and kick off development after the 50% advance payment.
                        </p>
                      </div>
                      {activeTcRecord && (
                        <div className="shrink-0 bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-[10px] font-mono text-gray-300 space-y-0.5">
                          <p className="text-emerald-300 font-bold">Status: {activeTcRecord.status || 'AGREED'}</p>
                          <p>Date: <span className="text-white">{activeTcRecord.acceptedDate || 'Recorded'}</span></p>
                          <p>Time: <span className="text-white">{activeTcRecord.acceptedTime || 'Verified'}</span></p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <a
                        href="https://wa.me/918310463417"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-3.5 rounded-xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/35 transition-all space-y-1 block"
                      >
                        <span className="text-[10px] font-mono text-[#25D366] font-bold uppercase block">Official WhatsApp</span>
                        <span className="text-white font-mono font-bold text-sm block">+91 83104 63417</span>
                        <span className="text-[11px] text-gray-300 inline-flex items-center gap-1">
                          Chat on WhatsApp <ExternalLink className="w-3 h-3" />
                        </span>
                      </a>

                      <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                        <span className="text-[10px] font-mono text-brand-teal font-bold uppercase block">S-CODERS Team Contacts</span>
                        <p className="text-gray-200 font-mono text-[11px]">
                          <strong className="text-white">Shreyas M.</strong> (Founder &amp; CEO)<br />
                          <a href="https://wa.me/918310463417" target="_blank" rel="noopener noreferrer" className="text-brand-teal hover:underline">+91 83104 63417</a>
                        </p>
                        <p className="text-gray-200 font-mono text-[11px] pt-1">
                          <strong className="text-white">Bhuvan M.</strong> (Tech Lead)<br />
                          <a href="https://wa.me/916363905989" target="_blank" rel="noopener noreferrer" className="text-brand-teal hover:underline">+91 63639 05989</a>
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                        <span className="text-[10px] font-mono text-brand-teal font-bold uppercase block">Company Location &amp; Address</span>
                        <p className="text-white font-semibold text-xs">S-CODERS (Bharat Tech Developers)</p>
                        <p className="text-gray-300 text-[11px] leading-relaxed">
                          Bengaluru, Karnataka, India — 560060
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
                        <span className="text-[10px] font-mono text-brand-teal font-bold uppercase block">Other Communication</span>
                        <a href="mailto:scoders82@gmail.com" className="text-white font-mono text-[11px] hover:text-brand-teal block truncate">
                          scoders82@gmail.com
                        </a>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <a
                            href="https://chat.whatsapp.com/CgksCDeW7LnINcEvGwn7kK"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded-lg bg-[#25D366]/15 border border-[#25D366]/35 text-[#25D366] text-[10px] font-mono font-bold hover:bg-[#25D366]/25"
                          >
                            Service Group
                          </a>
                          <a
                            href="https://chat.whatsapp.com/Dp1kVXukz0B3KXQq3FTuId?s=cl&p=a&mlu=4&ilr=4"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded-lg bg-white/10 border border-white/15 text-gray-200 text-[10px] font-mono font-bold hover:bg-white/20"
                          >
                            Support Care
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>

                  <ServiceProjectSpaceDashboard 
                    service={activeWorkspaceService} 
                    regInfo={regInfo} 
                    isAdmin={isAdmin}
                    currentUser={currentUser}
                    onUpdateRegInfo={async (updatedFields) => {
                      const svcId = activeWorkspaceService.id;
                      if (!regInfo?.key || regInfo.key === 'ENTER-KEY-TO-VERIFY') {
                        return { success: false, error: 'Please verify your Unique Registration Code (UID) first.' };
                      }
                      const result = await DatabaseEngine.updateServiceClientProfile({
                        serviceId: svcId,
                        uniqueKey: regInfo.key,
                        name: updatedFields.name,
                        email: updatedFields.email,
                        role: updatedFields.role,
                        budget: updatedFields.budget,
                        timeline: updatedFields.timeline,
                        requirements: updatedFields.requirements,
                        notes: updatedFields.notes,
                      });
                      if (result.success) {
                        setRegisteredKeys((prev) => {
                          const existingEntry = prev[svcId];
                          const baseEntry = existingEntry || {
                            key: regInfo.key,
                            name: regInfo.name || 'Authorized Client',
                            email: regInfo.email || '',
                            timestamp: new Date().toISOString(),
                          };
                          const next = {
                            ...prev,
                            [svcId]: {
                              ...baseEntry,
                              ...updatedFields,
                              timestamp: baseEntry.timestamp || new Date().toISOString(),
                            },
                          };
                          try {
                            localStorage.setItem('scoders_registered_services', JSON.stringify(next));
                          } catch {}
                          return next;
                        });
                      }
                      return result;
                    }}
                    onServiceCancelled={(cancelledSvcId, cancelledTitle) => {
                      setRegisteredKeys((prev) => {
                        const next = { ...prev };
                        delete next[cancelledSvcId];
                        return next;
                      });
                      setActiveWorkspaceService(null);
                      setCancelNotice(`"${cancelledTitle}" service order has been permanently cancelled and all associated client records have been deleted from the database.`);
                      setTimeout(() => setCancelNotice(null), 10000);
                    }}
                    onClose={() => setActiveWorkspaceService(null)} 
                  />
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Terms & Conditions, Payment & Project Development Policy Acceptance Modal */}
      <AnimatePresence>
        {isTcModalOpen && pendingWorkspaceService && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsTcModalOpen(false)}
              className="absolute inset-0 bg-black/85 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 12 }}
              className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#121422] border border-brand-teal/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 text-left"
            >
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-brand-teal/15 border border-brand-teal/30 text-brand-teal shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-brand-teal uppercase tracking-widest font-bold block">
                      S-CODERS Official Onboarding Policy
                    </span>
                    <h3 className="text-lg sm:text-xl font-display font-extrabold text-white leading-tight">
                      Terms &amp; Conditions &amp; Payment Policy
                    </h3>
                    <p className="text-[11px] font-mono text-gray-400 mt-0.5">
                      Service: <span className="text-white">{pendingWorkspaceService.title}</span> • UID: <span className="text-brand-teal font-bold">{pendingWorkspaceKey || 'DEFAULT'}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsTcModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  title="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs sm:text-sm text-gray-300 leading-relaxed">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                  <h4 className="font-bold text-white text-xs uppercase tracking-wider flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-brand-teal" />
                    <span>1. Payment Policy</span>
                  </h4>
                  <ul className="list-disc pl-5 space-y-1.5 text-gray-300">
                    <li>Once you discuss your requirements with the S-CODERS team and receive confirmation of the project idea and total quotation, you must pay <strong className="text-white">50% of the total project amount in advance</strong>.</li>
                    <li>Only after receiving the 50% advance payment will the S-CODERS team begin developing your website, application, AI agent, or UI/UX design.</li>
                    <li>After completing the development, deployment, and other agreed project requirements, you must pay the remaining <strong className="text-white">50% of the total amount</strong>.</li>
                    <li>The final payment must be completed after the project has been successfully developed and deployed.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 space-y-2">
                  <h4 className="font-bold text-red-300 text-xs uppercase tracking-wider flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-400" />
                    <span>2. Non-Payment Policy</span>
                  </h4>
                  <p className="text-gray-200 text-xs">
                    If the client fails to pay the remaining amount even after the S-CODERS team has completed the development and deployed the project on the internet, the following actions may be taken:
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-gray-200">
                    <li>S-CODERS reserves the right to suspend or restrict access to the deployed website or application.</li>
                    <li>The S-CODERS team may temporarily take the website offline until the outstanding payment is received.</li>
                    <li>If necessary, the team may proceed with removing the deployed website or application from the internet, subject to the agreed project terms and applicable laws.</li>
                    <li>The client will be responsible for the consequences of failing to complete the agreed payment.</li>
                  </ul>
                  <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3 mt-2">
                    <strong className="text-emerald-200">Important Guarantee:</strong> If you pay the agreed project amount in full and follow all agreed terms, S-CODERS will not interfere with, restrict, or remove your website or application.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 text-[11px] text-gray-300 font-mono">
                  <p className="text-white font-bold flex items-center gap-1.5">
                    <PhoneCall className="w-3.5 h-3.5 text-brand-teal" />
                    <span>Official S-CODERS Contact &amp; Headquarters</span>
                  </p>
                  <p>WhatsApp: <span className="text-brand-teal">+91 83104 63417</span> • Email: <span className="text-brand-teal">scoders82@gmail.com</span></p>
                  <p className="text-gray-400">Bengaluru, Karnataka, India</p>
                </div>
              </div>

              {/* Mandatory Unchecked-by-Default Checkbox */}
              <div className="pt-3 border-t border-white/10 space-y-3">
                <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-brand-teal/10 border border-brand-teal/30 cursor-pointer hover:bg-brand-teal/15 transition-all">
                  <input
                    type="checkbox"
                    checked={tcAgreedChecked}
                    onChange={(e) => {
                      setTcAgreedChecked(e.target.checked);
                      if (e.target.checked) setTcError(null);
                    }}
                    className="mt-0.5 w-4 h-4 rounded border-brand-teal/50 text-brand-teal focus:ring-brand-teal bg-black/40 cursor-pointer shrink-0"
                  />
                  <span className="text-xs sm:text-sm text-white font-medium leading-snug select-none">
                    "I agree to all the Terms &amp; Conditions, Payment Policies, Privacy Policies, and Project Development Policies of the S-CODERS team."
                  </span>
                </label>

                {!tcAgreedChecked && (
                  <p className="text-[11px] font-mono text-amber-300/90">
                    Please select the mandatory checkbox above to unlock S-CODERS contact details and your project workspace.
                  </p>
                )}

                {tcError && (
                  <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-mono">
                    {tcError}
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  disabled={tcSaving}
                  onClick={() => setIsTcModalOpen(false)}
                  className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-mono text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAcceptTcAndProceed}
                  disabled={!tcAgreedChecked || tcSaving}
                  className={`flex-1 py-3 px-4 rounded-xl font-display font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg ${
                    tcAgreedChecked && !tcSaving
                      ? 'bg-brand-teal hover:bg-white text-brand-dark shadow-brand-teal/25 cursor-pointer'
                      : 'bg-white/10 text-gray-500 border border-white/10 cursor-not-allowed shadow-none'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{tcSaving ? 'Saving Acceptance...' : 'Accept & Launch Workspace'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}

/* ========================================================================== */
/*                INDIVIDUAL HIGH-FIDELITY ACTIVE PLAYGROUNDS                */
/* ========================================================================== */

// 1. AI Agent Development Playground (ID: 'ai')
function AiAgentPlayground() {
  const [selectedTemplate, setSelectedTemplate] = useState('support');
  const [systemPrompt, setSystemPrompt] = useState('You are an expert customer relations manager representing S-CODERS.');
  const [selectedApis, setSelectedApis] = useState<string[]>(['gmail', 'slack']);
  const [isRunning, setIsRunning] = useState(false);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [agentStep, setAgentStep] = useState(0);

  const toggleApi = (api: string) => {
    setSelectedApis(prev => 
      prev.includes(api) ? prev.filter(item => item !== api) : [...prev, api]
    );
  };

  const templates = [
    { id: 'support', label: 'E-Commerce Auto-responder', prompt: 'You are an elite, helpful billing advisor. Analyze invoice discrepancies and reply on Gmail.' },
    { id: 'lead', label: 'Lead Classification Pipeline', prompt: 'Parse customer inquiries, score them from 1 to 10 based on criteria, and log high-scoring ones to Hubspot.' },
    { id: 'reconcile', label: 'PDF Invoice Data Extractor', prompt: 'Extract line items from uploaded PDF files, compute total sum taxes, and write records to PostgreSQL.' }
  ];

  const handleTemplateChange = (id: string) => {
    setSelectedTemplate(id);
    const templ = templates.find(t => t.id === id);
    if (templ) setSystemPrompt(templ.prompt);
  };

  const runPipeline = () => {
    setIsRunning(true);
    setTerminalLogs([]);
    setAgentStep(0);
  };

  useEffect(() => {
    if (!isRunning) return;

    const pipelineSteps = [
      `🕒 [${new Date().toLocaleTimeString()}] INITIATING MULTI-AGENT ARCHITECTURE (Gemini 3.5 Flash Model Core)`,
      `⚙️ Loading planning agent instructions: "${systemPrompt.substring(0, 45)}..."`,
      `🔌 Connecting integrated API sockets: [${selectedApis.join(', ').toUpperCase()}]`,
      `🔍 [AGENT STEP 1] Parsing payload schema trigger criteria...`,
      `🧠 [AGENT STEP 2] Thinking: "Received new inquiry. Plan: Check knowledge base database, formulate email draft, send QA alert."`,
      `💾 [AGENT STEP 3] Querying central documentation vector vector space... (Fetched 3 high-probability text match frames)`,
      `📝 [AGENT STEP 4] Running LLM synthesis loop for output drafting (364 output tokens generated)`,
      selectedApis.includes('slack') ? `💬 [AGENT STEP 5: TOOL TRIGGERED] Pushing notification payload card to #dispatch-qa channel on Slack...` : null,
      selectedApis.includes('gmail') ? `📧 [AGENT STEP 6: TOOL TRIGGERED] Formulating dynamic API payload and sending response email...` : null,
      `✅ [${new Date().toLocaleTimeString()}] Pipeline execution completed successfully. Status: 200 OK. Total execution time: 1.84s`
    ].filter(Boolean) as string[];

    if (agentStep < pipelineSteps.length) {
      const timer = setTimeout(() => {
        setTerminalLogs(prev => [...prev, pipelineSteps[agentStep]]);
        setAgentStep(prev => prev + 1);
      }, 700);
      return () => clearTimeout(timer);
    } else {
      setIsRunning(false);
    }
  }, [isRunning, agentStep]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full font-sans">
      {/* Left controls panel */}
      <div className="lg:col-span-5 bg-brand-dark/40 border border-white/5 rounded-2xl p-5 space-y-5">
        <div className="flex items-center gap-2 text-brand-teal font-mono text-[10px] font-bold tracking-widest uppercase">
          <Settings className="w-3.5 h-3.5" />
          Pipeline Configurations
        </div>

        {/* Template Selector */}
        <div className="space-y-2">
          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-wider font-bold">Select Agent Template</label>
          <div className="space-y-2">
            {templates.map(t => (
              <button
                key={t.id}
                onClick={() => handleTemplateChange(t.id)}
                className={`w-full text-left px-4 py-3 rounded-xl border text-xs transition-all cursor-pointer ${
                  selectedTemplate === t.id
                    ? 'bg-brand-teal/10 border-brand-teal text-white font-bold'
                    : 'bg-brand-dark/60 border-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Prompt Input */}
        <div className="space-y-2">
          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-wider font-bold">Base Agent Persona Prompt</label>
          <textarea
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            className="w-full bg-brand-dark/70 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-brand-teal h-24 resize-none leading-relaxed"
          />
        </div>

        {/* Tools integrations checkboxes */}
        <div className="space-y-2">
          <label className="block text-[10px] font-mono text-gray-500 uppercase tracking-wider font-bold font-bold">Mount Third-party API Tools</label>
          <div className="grid grid-cols-3 gap-2">
            {['gmail', 'slack', 'hubspot'].map(api => {
              const active = selectedApis.includes(api);
              return (
                <button
                  key={api}
                  onClick={() => toggleApi(api)}
                  className={`py-2 text-xs font-mono font-bold uppercase rounded-lg border transition-all cursor-pointer ${
                    active 
                      ? 'bg-brand-teal border-brand-teal text-brand-dark shadow-sm' 
                      : 'bg-brand-dark/60 border-white/5 text-gray-500 hover:text-white'
                  }`}
                >
                  {api}
                </button>
              );
            })}
          </div>
        </div>

        {/* Trigger Execute */}
        <button
          onClick={runPipeline}
          disabled={isRunning}
          className="w-full py-3 bg-brand-teal hover:bg-white text-brand-dark font-display font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-brand-teal/15"
        >
          {isRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          {isRunning ? 'Running Simulation Loop...' : 'Trigger Agent Execution'}
        </button>
      </div>

      {/* Right logger stream */}
      <div className="lg:col-span-7 bg-[#02040b] border border-white/5 rounded-2xl overflow-hidden flex flex-col h-[52vh] sm:h-full">
        {/* Top bar */}
        <div className="bg-brand-dark/80 px-4 py-2.5 border-b border-white/5 flex items-center justify-between text-xs text-gray-500">
          <span className="font-mono flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider">
            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
            Agent Core Terminal Log
          </span>
          <span className="font-mono text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            ONLINE
          </span>
        </div>

        {/* Logs viewport */}
        <div className="flex-1 p-5 font-mono text-[11px] space-y-2 overflow-y-auto leading-relaxed text-emerald-300">
          {terminalLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-gray-600">
              <Terminal className="w-8 h-8 mb-2 stroke-1" />
              <p>Terminal idle. Setup configurations and trigger the pipeline execution loop above!</p>
            </div>
          ) : (
            terminalLogs.map((log, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -5 }}
                animate={{ opacity: 1, x: 0 }}
                className={log.includes('completed') ? 'text-emerald-400 font-extrabold pt-2' : log.includes('🚨') || log.includes('🕒') ? 'text-white font-semibold' : ''}
              >
                {log}
              </motion.div>
            ))
          )}
        </div>
      </div>
      </div>
  );
}

// 2. Mobile Application Previewer (ID: 'mobile')
function MobileAppPlayground() {
  const [activeScreen, setActiveScreen] = useState<'scan' | 'fitness' | 'invoice'>('scan');
  
  // App-specific mock states
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'success'>('idle');
  const [workoutActive, setWorkoutActive] = useState(false);
  const [workoutTime, setWorkoutTime] = useState(0);
  const [workoutCalories, setWorkoutCalories] = useState(0);
  const [splitResult, setSplitResult] = useState<string | null>(null);
  const [billAmount, setBillAmount] = useState('1500');
  const [peopleCount, setPeopleCount] = useState('3');

  // Scanner timer
  const runScan = () => {
    setScanState('scanning');
    setTimeout(() => {
      setScanState('success');
    }, 2500);
  };

  // Workout timer
  useEffect(() => {
    let interval: any = null;
    if (workoutActive) {
      interval = setInterval(() => {
        setWorkoutTime(prev => prev + 1);
        setWorkoutCalories(prev => prev + Math.floor(Math.random() * 2) + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [workoutActive]);

  const handleCalculateSplit = () => {
    const amt = parseFloat(billAmount);
    const ppl = parseInt(peopleCount);
    if (!isNaN(amt) && !isNaN(ppl) && ppl > 0) {
      const perPerson = amt / ppl;
      setSplitResult(`₹${perPerson.toFixed(2)} per developer`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full font-sans">
      {/* Left sidebar controller */}
      <div className="lg:col-span-5 bg-brand-dark/40 border border-white/5 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-brand-teal font-mono text-[10px] font-bold tracking-widest uppercase">
          <Smartphone className="w-3.5 h-3.5" />
          Preview Mobile Sockets
        </div>

        <p className="text-gray-400 text-xs font-light leading-relaxed">
          S-CODERS constructs advanced cross-platform React Native apps. Switch between mock modules below to experience fluid client-ready app structures:
        </p>

        {/* Screen selectors */}
        <div className="space-y-2">
          {[
            { id: 'scan', title: 'AgroSmart Scan Engine', desc: 'Real-time agricultural leaf diagnostic simulation' },
            { id: 'fitness', title: 'FitSync Active Logger', desc: 'Real-time workout heartrate and community logs' },
            { id: 'invoice', title: 'FinFlow Split Checkout', desc: 'Enterprise Razorpay split billing calculator' },
          ].map(scr => (
            <button
              key={scr.id}
              onClick={() => {
                setActiveScreen(scr.id as any);
                setScanState('idle');
                setWorkoutActive(false);
                setWorkoutTime(0);
                setWorkoutCalories(0);
                setSplitResult(null);
              }}
              className={`w-full text-left px-4 py-3 rounded-xl border text-xs transition-all cursor-pointer ${
                activeScreen === scr.id
                  ? 'bg-brand-teal/10 border-brand-teal text-white font-bold'
                  : 'bg-brand-dark/60 border-white/5 text-gray-400 hover:text-white'
              }`}
            >
              <div className="font-semibold">{scr.title}</div>
              <div className="text-[10px] text-gray-500 font-normal font-sans mt-0.5">{scr.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Right iPhone viewport */}
      <div className="lg:col-span-7 flex justify-center items-center py-4 bg-[#010309] rounded-2xl border border-white/5 min-h-[50vh]">
        {/* Smartphone container */}
        <div className="w-[280px] h-[480px] bg-brand-dark rounded-[40px] border-[6px] border-gray-800 shadow-2xl relative flex flex-col justify-between overflow-hidden">
          {/* Top Speaker Slot */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-4 bg-gray-800 rounded-full z-20 flex items-center justify-center">
            <span className="w-1.5 h-1.5 bg-black rounded-full" />
          </div>

          {/* Screen Content */}
          <div className="flex-1 bg-[#090b14] pt-8 px-4 flex flex-col justify-between text-white relative">
            
            {/* Screen Header */}
            <div className="flex items-center justify-between text-[9px] font-mono text-gray-500 mb-4 border-b border-white/5 pb-2">
              <span className="font-bold">BTD NETWORK</span>
              <span>100% Core</span>
            </div>

            {/* SCREEN-SPECIFIC DESIGNS */}
            <div className="flex-grow flex flex-col justify-between">
              
              {/* SCREEN 1: Crop Scanner */}
              {activeScreen === 'scan' && (
                <div className="flex-1 flex flex-col justify-between">
                  <div className="text-center">
                    <span className="text-[8px] tracking-wider font-mono text-brand-teal uppercase font-bold">AgroSmart S-2</span>
                    <h4 className="text-sm font-bold mt-1">Leaf Disease Scan</h4>
                  </div>

                  {/* Scanning area viewport */}
                  <div className="my-4 h-32 bg-gray-900 rounded-2xl border border-white/10 relative overflow-hidden flex items-center justify-center">
                    {scanState === 'idle' && (
                      <div className="text-center p-3">
                        <p className="text-[10px] text-gray-400">Scan Crop Leaf Leaf to diagnose fungal anomalies</p>
                      </div>
                    )}
                    
                    {scanState === 'scanning' && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-brand-dark/80">
                        {/* Interactive scan line */}
                        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-teal animate-bounce" />
                        <RefreshCw className="w-6 h-6 text-brand-teal animate-spin mb-1.5" />
                        <span className="text-[9px] font-mono tracking-wider">AI DIAGNOSING...</span>
                      </div>
                    )}

                    {scanState === 'success' && (
                      <div className="absolute inset-0 bg-brand-teal/5 p-3 flex flex-col justify-between text-[11px]">
                        <div className="flex items-center gap-1.5 text-brand-teal font-bold font-mono text-[9px]">
                          <CheckCircle className="w-3.5 h-3.5" />
                          DIAGNOSIS COMPLETE
                        </div>
                        <div>
                          <p className="font-bold text-white text-xs">Rust Fungus (Puccinia)</p>
                          <p className="text-gray-400 text-[9px] mt-0.5">Confidence: 94.6%</p>
                        </div>
                        <p className="text-[8px] text-gray-400 border-t border-white/5 pt-1.5 leading-snug">
                          Recommendation: Copper fungicides with customized irrigation.
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={runScan}
                    disabled={scanState === 'scanning'}
                    className="w-full py-2 bg-brand-teal hover:bg-white text-brand-dark font-display font-black text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                  >
                    {scanState === 'scanning' ? 'Analysing Crop...' : 'Simulate Leaf Camera Scan'}
                  </button>
                </div>
              )}

              {/* SCREEN 2: Fitness Active Tracker */}
              {activeScreen === 'fitness' && (
                <div className="flex-1 flex flex-col justify-between">
                  <div className="text-center">
                    <span className="text-[8px] tracking-wider font-mono text-brand-coral uppercase font-bold">FitSync S-Card</span>
                    <h4 className="text-sm font-bold mt-1">CrossFit Active Session</h4>
                  </div>

                  {/* Active telemetry logs */}
                  <div className="my-4 bg-white/5 p-4 rounded-2xl border border-white/5 text-center space-y-1">
                    <p className="text-[9px] font-mono text-gray-500 uppercase tracking-widest font-bold">Duration Time</p>
                    <p className="font-mono text-xl font-bold text-white">
                      00:{workoutTime < 10 ? `0${workoutTime}` : workoutTime}
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/5 text-xs">
                      <div>
                        <p className="text-[8px] text-gray-500 font-mono">CALORIES</p>
                        <p className="font-bold text-brand-coral">{workoutCalories} kcal</p>
                      </div>
                      <div>
                        <p className="text-[8px] text-gray-500 font-mono">HEARTRATE</p>
                        <p className="font-bold text-emerald-400">{workoutActive ? 120 + Math.floor(Math.random() * 25) : 74} BPM</p>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setWorkoutActive(prev => !prev)}
                    className={`w-full py-2 font-display font-black text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer ${
                      workoutActive ? 'bg-red-500 hover:bg-red-400 text-white' : 'bg-brand-teal hover:bg-white text-brand-dark'
                    }`}
                  >
                    {workoutActive ? 'Stop Session' : 'Start Active Workout'}
                  </button>
                </div>
              )}

              {/* SCREEN 3: Invoice Splits */}
              {activeScreen === 'invoice' && (
                <div className="flex-1 flex flex-col justify-between space-y-3">
                  <div className="text-center">
                    <span className="text-[8px] tracking-wider font-mono text-brand-teal uppercase font-bold">FinFlow Billing</span>
                    <h4 className="text-sm font-bold mt-1">SaaS Split Invoice</h4>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="space-y-1">
                      <label className="text-[8px] font-mono text-gray-500 uppercase font-bold">Total Bill Amount (₹)</label>
                      <input
                        type="text"
                        value={billAmount}
                        onChange={(e) => setBillAmount(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-xs focus:outline-none focus:border-brand-teal"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[8px] font-mono text-gray-500 uppercase font-bold">Divide Between (No. of People)</label>
                      <input
                        type="text"
                        value={peopleCount}
                        onChange={(e) => setPeopleCount(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-xs focus:outline-none focus:border-brand-teal"
                      />
                    </div>
                    
                    {splitResult && (
                      <div className="p-2 bg-brand-teal/10 rounded border border-brand-teal/20 text-center text-brand-teal font-mono text-[10px] font-bold">
                        {splitResult}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={handleCalculateSplit}
                    className="w-full py-2 bg-brand-teal hover:bg-white text-brand-dark font-display font-black text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                  >
                    Calculate Split Pay
                  </button>
                </div>
              )}

            </div>

            {/* Bottom Indicator Bar */}
            <div className="py-2 flex justify-center">
              <span className="w-16 h-1 bg-gray-800 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// 3. Website Theme Customizer Playground (ID: 'web')
function WebsiteStylerPlayground() {
  const [accent, setAccent] = useState<'neon' | 'mint' | 'coral' | 'gold'>('neon');
  const [layout, setLayout] = useState<'bento' | 'split'>('bento');
  const [font, setFont] = useState<'sans' | 'mono'>('sans');
  const [tab, setTab] = useState<'preview' | 'code'>('preview');

  const accentColors = {
    neon: { border: 'border-indigo-500', text: 'text-indigo-400', bg: 'bg-indigo-500', hex: '#6366f1', glow: 'shadow-indigo-500/10' },
    mint: { border: 'border-emerald-500', text: 'text-emerald-400', bg: 'bg-emerald-500', hex: '#10b981', glow: 'shadow-emerald-500/10' },
    coral: { border: 'border-orange-500', text: 'text-orange-400', bg: 'bg-orange-500', hex: '#f97316', glow: 'shadow-orange-500/10' },
    gold: { border: 'border-amber-500', text: 'text-amber-400', bg: 'bg-amber-500', hex: '#f59e0b', glow: 'shadow-amber-500/10' },
  };

  const codeTemplate = `import React from 'react';

export default function CustomLandingPage() {
  return (
    <div className="min-h-screen bg-[#030712] text-white font-${font === 'sans' ? 'sans' : 'mono'}">
      {/* Dynamic Navigation */}
      <header className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between border-b border-white/5">
        <span className="text-xl font-black tracking-tight text-white uppercase">
          LAUNCH<span style={{ color: '${accentColors[accent].hex}' }}>X</span>
        </span>
        <button className="px-4 py-2 text-xs font-mono tracking-widest uppercase bg-white/5 hover:bg-white/10 rounded-lg transition-all">
          Launch App
        </button>
      </header>

      {/* Main Core Section */}
      <main className="max-w-7xl mx-auto px-6 py-16">
        ${layout === 'bento' ? `
        {/* Bento Box Layout */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white/5 border border-white/5 p-8 rounded-3xl">
            <h1 className="text-3xl font-extrabold tracking-tight">
              Next-Generation Digital <span style={{ color: '${accentColors[accent].hex}' }}>Capabilities</span>
            </h1>
          </div>
          <div className="bg-white/5 border border-white/5 p-8 rounded-3xl">
            <p className="text-sm text-gray-400">Autonomous pipelines scaled instantly.</p>
          </div>
        </div>
        ` : `
        {/* Split Container Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-4xl font-black tracking-tight leading-none mb-4">
              Infinite Scale <span style={{ color: '${accentColors[accent].hex}' }}>Unified</span>
            </h1>
            <p className="text-gray-400 text-sm">Deploy high-concurrency clusters on cloud storage easily.</p>
          </div>
          <div className="bg-white/5 border border-white/5 p-8 rounded-3xl h-64">
            <span className="text-[9px] font-mono tracking-wider text-gray-500 uppercase block mb-1">Interactive Telemetry</span>
          </div>
        </div>
        `}
      </main>
    </div>
  );
}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full font-sans">
      {/* Control Pane */}
      <div className="lg:col-span-5 bg-brand-dark/40 border border-white/5 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-brand-teal font-mono text-[10px] font-bold tracking-widest uppercase">
          <Layout className="w-3.5 h-3.5" />
          Style Configurator
        </div>

        {/* Color Toggles */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-gray-500 uppercase font-bold">Theme Primary Color</label>
          <div className="grid grid-cols-4 gap-2">
            {(['neon', 'mint', 'coral', 'gold'] as const).map(color => (
              <button
                key={color}
                onClick={() => setAccent(color)}
                className={`py-2 text-xs font-semibold capitalize rounded-lg border transition-all cursor-pointer ${
                  accent === color
                    ? 'bg-brand-teal/10 border-brand-teal text-white'
                    : 'bg-brand-dark/60 border-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {color}
              </button>
            ))}
          </div>
        </div>

        {/* Layout Selector */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-gray-500 uppercase font-bold font-bold">Visual Wireframe Layout</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'bento', label: 'Bento Grid System' },
              { id: 'split', label: 'Split Columns Hero' }
            ].map(lay => (
              <button
                key={lay.id}
                onClick={() => setLayout(lay.id as any)}
                className={`py-2 px-3 text-xs text-left rounded-lg border transition-all cursor-pointer ${
                  layout === lay.id
                    ? 'bg-brand-teal/10 border-brand-teal text-white font-bold'
                    : 'bg-brand-dark/60 border-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {lay.label}
              </button>
            ))}
          </div>
        </div>

        {/* Typography */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-gray-500 uppercase font-bold">System Font Hierarchy</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'sans', label: 'Inter Sans-serif' },
              { id: 'mono', label: 'JetBrains Monospace' }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setFont(f.id as any)}
                className={`py-2 px-3 text-xs text-left rounded-lg border transition-all cursor-pointer ${
                  font === f.id
                    ? 'bg-brand-teal/10 border-brand-teal text-white font-bold'
                    : 'bg-brand-dark/60 border-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Render/Code View */}
      <div className="lg:col-span-7 bg-[#02040a] border border-white/5 rounded-2xl overflow-hidden flex flex-col h-[52vh] sm:h-full">
        {/* Toggle View Tabs */}
        <div className="bg-brand-dark/80 px-4 py-2 border-b border-white/5 flex items-center justify-between text-xs text-gray-400">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('preview')}
              className={`px-3 py-1 rounded text-xs cursor-pointer ${
                tab === 'preview' ? 'bg-white/10 text-white font-bold' : 'hover:text-white'
              }`}
            >
              Live Render Preview
            </button>
            <button
              onClick={() => setTab('code')}
              className={`px-3 py-1 rounded text-xs cursor-pointer ${
                tab === 'code' ? 'bg-white/10 text-white font-bold' : 'hover:text-white'
              }`}
            >
              Export Code Boilerplate
            </button>
          </div>
          <span className="font-mono text-[9px] text-gray-500 uppercase tracking-widest">Web Engine S-3</span>
        </div>

        {/* Render Viewport */}
        <div className="flex-grow overflow-y-auto p-5">
          {tab === 'preview' ? (
            <div className={`h-full min-h-[30vh] bg-gray-950 border border-white/5 rounded-2xl p-6 font-${font} transition-all duration-300 relative overflow-hidden flex flex-col justify-between shadow-2xl ${accentColors[accent].glow}`}>
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <span className={`text-sm font-black tracking-widest uppercase ${accentColors[accent].text}`}>
                  LAUNCH<span className="text-white">X</span>
                </span>
                <span className="text-[8px] font-mono text-gray-500 uppercase tracking-widest">Secure Client Node</span>
              </div>

              {/* Main Dynamic Block */}
              {layout === 'bento' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
                  <div className="sm:col-span-2 bg-white/5 border border-white/5 p-4 rounded-xl">
                    <h4 className="text-sm sm:text-base font-extrabold tracking-tight">
                      Next-Generation Digital <span className={accentColors[accent].text}>Capabilities</span>
                    </h4>
                  </div>
                  <div className="bg-white/5 border border-white/5 p-4 rounded-xl flex items-center">
                    <p className="text-[10px] text-gray-400">Autonomous pipelines scaled instantly.</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4 items-center">
                  <div>
                    <h4 className="text-base font-black tracking-tight leading-none mb-1">
                      Infinite Scale <span className={accentColors[accent].text}>Unified</span>
                    </h4>
                    <p className="text-gray-400 text-[10px] leading-relaxed">Deploy high-concurrency clusters on cloud storage easily.</p>
                  </div>
                  <div className="bg-white/5 border border-white/5 p-3 rounded-xl h-20 flex flex-col justify-between">
                    <span className="text-[7px] font-mono tracking-wider text-gray-500 uppercase block">Active telemetry</span>
                    <span className="text-xs font-bold text-emerald-400">99.98% uptime status</span>
                  </div>
                </div>
              )}

              {/* Action Button */}
              <button className={`w-full py-2 font-mono text-[9px] uppercase tracking-widest text-white rounded-lg transition-all ${accentColors[accent].bg} hover:scale-102`}>
                Deploy Cloud Assets
              </button>
            </div>
          ) : (
            <pre className="p-4 bg-brand-dark rounded-xl text-[10px] text-gray-400 overflow-x-auto h-full font-mono">
              <code>{codeTemplate}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

// 4. Cloud Server REST Client Console Playground (ID: 'software')
function ApiClientPlayground() {
  const [method, setMethod] = useState<'GET' | 'POST'>('GET');
  const [endpoint, setEndpoint] = useState('/api/v1/database/users');
  const [isRequesting, setIsRequesting] = useState(false);
  const [responseCode, setResponseCode] = useState<number | null>(null);
  const [responseTime, setResponseTime] = useState<number | null>(null);
  const [responseJson, setResponseJson] = useState<string | null>(null);

  const endpointConfigs = {
    '/api/v1/database/users': {
      GET: {
        response: {
          status: 'success',
          usersCount: 4,
          results: [
            { id: 'usr_879a', name: 'Bhuvan M', role: 'Tech Lead', company: 'S-CODERS • Bharat Tech Developers' },
            { id: 'usr_102d', name: 'Shreyas M', role: 'Founder & CEO', company: 'S-CODERS HQ' },
            { id: 'usr_443c', name: 'Lokesh A', role: 'Co-Founder', company: 'S-CODERS Core' }
          ]
        },
        payload: ''
      },
      POST: {
        response: {
          status: 'success',
          message: 'Client added to dispatcher queue successfully',
          assignedCluster: 'bengaluru-node-alpha',
          timestamp: new Date().toISOString()
        },
        payload: JSON.stringify({ name: 'Naveen Rao', email: 'naveen@startup.in', role: 'client' }, null, 2)
      }
    },
    '/api/v1/payments/split': {
      GET: {
        response: {
          status: 'success',
          activeTransfers: 2,
          routeConfiguration: { merchantId: 'merch_razor_982B', settlementCycle: 'T+1 split route' }
        },
        payload: ''
      },
      POST: {
        response: {
          status: 'success',
          transactionId: 'TXN-RAZOR-908123A',
          transfersLinked: [
            { id: 'sub_pay_1', recipient: 'Shreyas M', amount: 15000, status: 'transferred' },
            { id: 'sub_pay_2', recipient: 'Bhuvan M', amount: 10000, status: 'transferred' }
          ]
        },
        payload: JSON.stringify({ invoiceId: 'INV-2026-004', amount: 25000, recipientSplits: ['shreyas', 'bhuvan'] }, null, 2)
      }
    }
  };

  const handleSend = () => {
    setIsRequesting(true);
    setResponseCode(null);
    setResponseJson(null);

    setTimeout(() => {
      const config = endpointConfigs[endpoint as keyof typeof endpointConfigs];
      const details = config ? config[method] : { response: { error: 'Not Found' } };
      setResponseCode(200);
      setResponseTime(Math.floor(Math.random() * 18) + 12);
      setResponseJson(JSON.stringify(details.response, null, 2));
      setIsRequesting(false);
    }, 1200);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full font-sans">
      {/* Control panel */}
      <div className="lg:col-span-5 bg-brand-dark/40 border border-white/5 rounded-2xl p-5 space-y-4 text-xs">
        <div className="flex items-center gap-2 text-brand-teal font-mono text-[10px] font-bold tracking-widest uppercase">
          <Database className="w-3.5 h-3.5" />
          Request Composer
        </div>

        {/* Method & Endpoint selection */}
        <div className="flex gap-2">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as any)}
            className="bg-brand-dark border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-brand-teal font-mono uppercase font-bold"
          >
            <option value="GET">GET</option>
            <option value="POST">POST</option>
          </select>

          <select
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            className="flex-1 bg-brand-dark border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-brand-teal font-mono"
          >
            <option value="/api/v1/database/users">/api/v1/database/users</option>
            <option value="/api/v1/payments/split">/api/v1/payments/split</option>
          </select>
        </div>

        {/* Body input if POST */}
        {method === 'POST' && (
          <div className="space-y-1.5">
            <label className="block text-[10px] font-mono text-gray-500 uppercase font-bold">Request JSON Payload Body</label>
            <pre className="p-3 bg-brand-dark/80 rounded-xl text-[10px] text-gray-400 font-mono overflow-x-auto border border-white/5">
              <code>{endpointConfigs[endpoint as keyof typeof endpointConfigs]?.POST?.payload || '{}'}</code>
            </pre>
          </div>
        )}

        <button
          onClick={handleSend}
          disabled={isRequesting}
          className="w-full py-3 bg-brand-teal hover:bg-white text-brand-dark font-display font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-brand-teal/15"
        >
          {isRequesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          {isRequesting ? 'Resolving Network Node...' : 'Send REST request'}
        </button>
      </div>

      {/* Response viewport */}
      <div className="lg:col-span-7 bg-[#02040b] border border-white/5 rounded-2xl overflow-hidden flex flex-col h-[52vh] sm:h-full">
        {/* Top bar status */}
        <div className="bg-brand-dark/80 px-4 py-2 border-b border-white/5 flex items-center justify-between text-xs text-gray-500">
          <span className="font-mono flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider">
            <Terminal className="w-3.5 h-3.5 text-brand-teal" />
            Response Viewer
          </span>
          {responseCode && (
            <div className="flex gap-3 text-[10px] font-mono font-bold">
              <span className="text-emerald-400">STATUS: {responseCode} OK</span>
              <span className="text-gray-500">TIME: {responseTime}ms</span>
            </div>
          )}
        </div>

        {/* Console view */}
        <div className="flex-1 p-5 font-mono text-[11px] overflow-y-auto leading-relaxed text-emerald-300">
          {isRequesting ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-gray-600">
              <RefreshCw className="w-8 h-8 mb-2 animate-spin text-brand-teal" />
              <p>Contacting server node gateway...</p>
            </div>
          ) : responseJson ? (
            <pre className="h-full"><code>{responseJson}</code></pre>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-gray-600">
              <Database className="w-8 h-8 mb-2 stroke-1" />
              <p>Console idle. Compile parameters and click "Send REST Request" above!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 5. UI/UX Wireframe Prototype Workspace Playground (ID: 'design')
function DesignSystemPlayground() {
  const [radius, setRadius] = useState<number>(12);
  const [padding, setPadding] = useState<number>(24);
  const [shadow, setShadow] = useState<'none' | 'small' | 'glowing'>('glowing');
  const [theme, setTheme] = useState<'blueprint' | 'slate'>('slate');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full font-sans text-xs">
      {/* Sidebar Controller */}
      <div className="lg:col-span-5 bg-brand-dark/40 border border-white/5 rounded-2xl p-5 space-y-5">
        <div className="flex items-center gap-2 text-brand-teal font-mono text-[10px] font-bold tracking-widest uppercase">
          <Palette className="w-3.5 h-3.5" />
          Figma Token Inspector
        </div>

        {/* Sliders */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-[10px] text-gray-500">
              <span>BORDER RADIUS (px)</span>
              <span className="text-brand-teal font-bold">{radius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              value={radius}
              onChange={(e) => setRadius(parseInt(e.target.value))}
              className="w-full accent-brand-teal bg-white/10 rounded-lg cursor-pointer h-1.5"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between font-mono text-[10px] text-gray-500">
              <span>CARD PADDING (px)</span>
              <span className="text-brand-teal font-bold">{padding}px</span>
            </div>
            <input
              type="range"
              min={12}
              max={44}
              value={padding}
              onChange={(e) => setPadding(parseInt(e.target.value))}
              className="w-full accent-brand-teal bg-white/10 rounded-lg cursor-pointer h-1.5"
            />
          </div>
        </div>

        {/* Shadows toggles */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-gray-500 uppercase font-bold">Shadow Elevation Glow</label>
          <div className="grid grid-cols-3 gap-2">
            {(['none', 'small', 'glowing'] as const).map(sh => (
              <button
                key={sh}
                onClick={() => setShadow(sh)}
                className={`py-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                  shadow === sh
                    ? 'bg-brand-teal/10 border-brand-teal text-white'
                    : 'bg-brand-dark/60 border-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {sh}
              </button>
            ))}
          </div>
        </div>

        {/* Blueprint Theme toggles */}
        <div className="space-y-1.5">
          <label className="block text-[10px] font-mono text-gray-500 uppercase font-bold">Workspace Viewport Preset</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'slate', label: 'High Contrast Slate' },
              { id: 'blueprint', label: 'Technical Blueprint Blueprint' }
            ].map(thm => (
              <button
                key={thm.id}
                onClick={() => setTheme(thm.id as any)}
                className={`py-2 px-3 text-xs text-left rounded-lg border transition-all cursor-pointer ${
                  theme === thm.id
                    ? 'bg-brand-teal/10 border-brand-teal text-white font-bold'
                    : 'bg-brand-dark/60 border-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {thm.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Render Canvas */}
      <div className="lg:col-span-7 flex items-center justify-center py-6 bg-[#010309] border border-white/5 rounded-2xl relative min-h-[40h] sm:min-h-[50vh] overflow-hidden">
        {/* Dynamic Canvas styling based on selections */}
        <div
          className="w-full max-w-sm transition-all duration-300"
          style={{
            borderRadius: `${radius}px`,
            padding: `${padding}px`,
            backgroundColor: theme === 'blueprint' ? '#001c40' : '#0e111d',
            border: theme === 'blueprint' ? '1.5px dashed #00ffff' : '1px solid rgba(255,255,255,0.08)',
            boxShadow: shadow === 'glowing' ? '0 10px 40px -10px rgba(13,245,227,0.18)' : shadow === 'small' ? '0 4px 12px rgba(0,0,0,0.5)' : 'none'
          }}
        >
          {/* Mock element inside custom card container */}
          <div className="flex items-center gap-3 mb-4">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${theme === 'blueprint' ? 'bg-[#00ffff]/10 border border-[#00ffff] text-[#00ffff]' : 'bg-brand-teal/10 border border-brand-teal/20 text-brand-teal'}`}>
              B
            </div>
            <div>
              <h4 className="font-bold text-white leading-none">Dynamic Card Container</h4>
              <span className="text-[8px] font-mono text-gray-500 uppercase mt-0.5 block">Interactive UI Blueprint</span>
            </div>
          </div>

          <p className="text-gray-400 text-xs font-light leading-relaxed mb-4">
            Interact with the Token controllers on the left. The custom React card component container adapts dynamically in real-time, matching spacing parameters.
          </p>

          <div className="flex gap-2">
            <button className={`px-4 py-2 text-[10px] font-mono tracking-widest uppercase rounded-lg transition-all font-bold ${theme === 'blueprint' ? 'bg-[#00ffff]/15 border border-[#00ffff] text-[#00ffff]' : 'bg-brand-teal text-brand-dark'}`}>
              Settle
            </button>
            <button className="px-4 py-2 text-[10px] font-mono tracking-widest uppercase rounded-lg bg-white/5 border border-white/5 text-gray-400">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// 6. S-CODERS Intelligent Consultation Advisor Playground (ID: 'workshops')
function ConsultancyAdvisorPlayground() {
  const [frontend, setFrontend] = useState('react');
  const [backend, setBackend] = useState('express');
  const [db, setDb] = useState('postgres');
  const [problem, setProblem] = useState('scaling');
  const [isGenerating, setIsGenerating] = useState(false);
  const [proposal, setProposal] = useState('');

  const generateProposal = () => {
    setIsGenerating(true);
    setProposal('');

    const template = `### 📋 BTD CUSTOM ENGINEERING ARCHITECTURE PROPOSAL

**Target Objective**: Resolve key bottlenecks regarding **${problem.toUpperCase()}** using high-concurrency systems.

---

### 🏛️ Proposed Technical Stack
- **Frontend Layer**: **${frontend.toUpperCase()}** structured with responsive styling, server-side render compilation, and fluid Framer Motion transitions.
- **Backend Architecture**: **${backend.toUpperCase()}** structured as a modular REST API, mounting secure auth middleware, and proxying Gemini queries.
- **Data Persistence**: **${db.toUpperCase()}** cluster backed by automated backups, optimized connection pools, and strict indexing.

---

### 🛡️ Core Recommended Implementation Steps:
1. **Lazy SDK Initialization**: Restructure database connections and third-party secrets securely using environment configurations to prevent server crashes.
2. **Reverse Proxying**: Forward all external client operations cleanly through Express routes to maintain secret API credentials client-side.
3. **Caching Gateway**: Mitigate heavy read traffic by establishing a caching layer with automated TTL policies.
4. **Queue Dispatcher**: Decouple heavy calculations by creating background worker threads.

---

*Prepared by Shreyas M. & the S-CODERS • Bharat Tech Developers technical board.*`;

    let cursor = 0;
    const interval = setInterval(() => {
      setProposal(prev => prev + template.charAt(cursor));
      cursor++;
      if (cursor >= template.length) {
        clearInterval(interval);
        setIsGenerating(false);
      }
    }, 12);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full font-sans text-xs">
      {/* Form column */}
      <div className="lg:col-span-5 bg-brand-dark/40 border border-white/5 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-brand-teal font-mono text-[10px] font-bold tracking-widest uppercase">
          <Users className="w-3.5 h-3.5" />
          Technical Questionnaire
        </div>

        {/* Dropdowns selection */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[8px] font-mono text-gray-500 uppercase font-bold">Frontend Stack</label>
            <select
              value={frontend}
              onChange={(e) => setFrontend(e.target.value)}
              className="w-full bg-brand-dark border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="react">React / Vite</option>
              <option value="nextjs">Next.js</option>
              <option value="react-native">React Native</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[8px] font-mono text-gray-500 uppercase font-bold font-bold">Backend Stack</label>
            <select
              value={backend}
              onChange={(e) => setBackend(e.target.value)}
              className="w-full bg-brand-dark border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="express">Express.js</option>
              <option value="fastapi">FastAPI</option>
              <option value="n8n">n8n Automations</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[8px] font-mono text-gray-500 uppercase font-bold">Database Persistence</label>
            <select
              value={db}
              onChange={(e) => setDb(e.target.value)}
              className="w-full bg-brand-dark border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="postgres">PostgreSQL</option>
              <option value="firestore">Firestore</option>
              <option value="mongodb">MongoDB</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[8px] font-mono text-gray-500 uppercase font-bold">Business Friction</label>
            <select
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              className="w-full bg-brand-dark border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="scaling">Uptime / Scaling</option>
              <option value="manual ops">Manual Operations</option>
              <option value="low conversions">Low Conversions</option>
            </select>
          </div>
        </div>

        <button
          onClick={generateProposal}
          disabled={isGenerating}
          className="w-full py-3 bg-brand-teal hover:bg-white text-brand-dark font-display font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-brand-teal/15"
        >
          {isGenerating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          {isGenerating ? 'Mapping Architectures...' : 'Generate Architecture Proposal'}
        </button>
      </div>

      {/* Output proposal */}
      <div className="lg:col-span-7 bg-[#02040b] border border-white/5 rounded-2xl overflow-hidden flex flex-col h-[52vh] sm:h-full">
        <div className="bg-brand-dark/80 px-4 py-2 border-b border-white/5 flex items-center justify-between text-xs text-gray-500">
          <span className="font-mono flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider">
            <Terminal className="w-3.5 h-3.5 text-brand-teal" />
            Proposal Render Output
          </span>
          <span className="font-mono text-[9px] tracking-widest text-emerald-400 font-bold uppercase">
            COMPILING
          </span>
        </div>

        <div className="flex-grow p-6 overflow-y-auto font-sans leading-relaxed text-slate-300 select-text text-xs whitespace-pre-wrap max-h-72 sm:max-h-none">
          {proposal ? (
            <div className="space-y-3 prose prose-invert prose-xs">{proposal}</div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-gray-600">
              <Laptop className="w-8 h-8 mb-2 stroke-1" />
              <p>Proposal stream idle. Fill out technical questionnaires and trigger the compilation advisor above!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/*                S-CODERS CLIENT PROJECT SPACE DASHBOARD                     */
/* ========================================================================== */
export function ServiceProjectSpaceDashboard({ 
  service, 
  regInfo, 
  isAdmin = false,
  currentUser = null,
  onUpdateRegInfo,
  onServiceCancelled,
  onClose 
}: { 
  service: any; 
  regInfo: any; 
  isAdmin?: boolean;
  currentUser?: AppUser | null;
  onUpdateRegInfo?: (updated: {
    name?: string;
    email?: string;
    role?: string;
    budget?: string;
    timeline?: string;
    requirements?: string;
    notes?: string;
  }) => Promise<{ success: boolean; error?: string; record?: any } | void> | void;
  onServiceCancelled?: (serviceId: string, serviceTitle: string) => void;
  onClose: () => void; 
}) {
  // Tab controller matching Workshop section layout (5 clean tabs)
  const [activeTab, setActiveTab] = useState<'discussion' | 'sandbox' | 'resources' | 'developers' | 'feedback'>('discussion');

  const draftStorageKey = `scoders_service_draft_${service.id}_${regInfo?.key || 'active'}`;

  const loadInitialDraft = () => {
    try {
      const saved = localStorage.getItem(draftStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  };
  const initialDraft = loadInitialDraft();

  // Client Details & Feedback Form State (with Auto-Save)
  const [feedName, setFeedName] = useState(initialDraft?.name ?? regInfo.name ?? '');
  const [feedEmail, setFeedEmail] = useState(initialDraft?.email ?? regInfo.email ?? '');
  const [feedRole, setFeedRole] = useState(initialDraft?.role ?? regInfo.role ?? '');
  const [feedRating, setFeedRating] = useState<number>(initialDraft?.rating ?? 5);
  const [feedExperience, setFeedExperience] = useState(initialDraft?.experience ?? regInfo.notes ?? regInfo.requirements ?? '');
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  // Auto-save & Manual Save feedback states
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [manualSaveFlash, setManualSaveFlash] = useState(false);
  const isFirstRenderRef = React.useRef(true);

  useEffect(() => {
    isFirstRenderRef.current = true;
    const saved = loadInitialDraft();
    setFeedName(saved?.name ?? regInfo.name ?? '');
    setFeedEmail(saved?.email ?? regInfo.email ?? '');
    setFeedRole(saved?.role ?? regInfo.role ?? '');
    setFeedRating(typeof saved?.rating === 'number' ? saved.rating : 5);
    setFeedExperience(saved?.experience ?? regInfo.notes ?? regInfo.requirements ?? '');
  }, [service.id, regInfo?.key]);

  // Cancel Service Confirmation Pop-up states
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Resend Service Confirmation Email states
  const [resendingWorkspaceEmail, setResendingWorkspaceEmail] = useState(false);
  const [workspaceResendStatus, setWorkspaceResendStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleResendServiceWorkspaceEmail = async () => {
    if (!regInfo?.key || regInfo.key === 'ENTER-KEY-TO-VERIFY' || resendingWorkspaceEmail) return;
    setResendingWorkspaceEmail(true);
    setWorkspaceResendStatus(null);
    try {
      const targetEmail = (feedEmail || regInfo?.email || '').trim().toLowerCase();
      const res = await fetch('/api/registrations/resend-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: regInfo.key,
          email: targetEmail || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      const delivered = Boolean(res.ok && json?.success && json?.realEmailDelivered === true);
      if (!delivered) {
        setWorkspaceResendStatus({
          ok: false,
          msg: json?.error || 'Could not deliver confirmation email to your inbox. Please try again.',
        });
        return;
      }
      setWorkspaceResendStatus({
        ok: true,
        msg: `Confirmation email delivered to ${json.to || targetEmail} from scoders82@gmail.com!`,
      });
    } catch {
      setWorkspaceResendStatus({ ok: false, msg: 'Network error while resending confirmation email.' });
    } finally {
      setResendingWorkspaceEmail(false);
    }
  };

  const persistClientInformation = async (syncBackend: boolean = true): Promise<boolean> => {
    try {
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          name: feedName,
          email: feedEmail,
          role: feedRole,
          rating: feedRating,
          experience: feedExperience,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {}

    if (syncBackend && (!regInfo?.key || regInfo.key === 'ENTER-KEY-TO-VERIFY')) {
      setSaveErrorMsg('Please register or verify your Unique Registration Code (UID) first before saving.');
      setAutoSaveStatus('error');
      return false;
    }

    if (syncBackend && onUpdateRegInfo) {
      try {
        const res = await onUpdateRegInfo({
          name: feedName,
          email: feedEmail,
          role: feedRole,
          notes: feedExperience,
        });
        if (res && typeof res === 'object' && 'success' in res && !res.success) {
          setSaveErrorMsg(res.error || 'Could not save details to backend database.');
          setAutoSaveStatus('error');
          return false;
        }
      } catch (err: any) {
        setSaveErrorMsg(err?.message || 'Failed to sync changes to database.');
        setAutoSaveStatus('error');
        return false;
      }
    }
    setSaveErrorMsg(null);
    setAutoSaveStatus('saved');
    return true;
  };

  // Automatic Auto-Save whenever client information or form fields change
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    setAutoSaveStatus('saving');
    const timer = setTimeout(() => {
      void persistClientInformation(true);
    }, 500);
    return () => clearTimeout(timer);
  }, [feedName, feedEmail, feedRole, feedRating, feedExperience]);

  const handleManualSave = async () => {
    setAutoSaveStatus('saving');
    const ok = await persistClientInformation(true);
    if (ok) {
      setManualSaveFlash(true);
      setTimeout(() => setManualSaveFlash(false), 2000);
    }
  };

  const handleCloseWorkspace = async () => {
    await persistClientInformation(true);
    onClose();
  };

  const handleConfirmCancelService = async () => {
    if (isCancelling) return;
    setIsCancelling(true);
    setCancelError(null);
    try {
      const result = await DatabaseEngine.cancelServiceOrder({
        serviceId: service.id,
        uniqueKey: regInfo?.key,
        clientEmail: feedEmail || regInfo?.email,
        chatId: regInfo?.chatId,
      });
      if (!result.success) {
        setCancelError(result.error || 'Could not complete cancellation. Please try again.');
        setIsCancelling(false);
        return;
      }
      setShowCancelConfirm(false);
      setIsCancelling(false);
      if (onServiceCancelled) {
        onServiceCancelled(service.id, service.title);
      } else {
        onClose();
      }
    } catch (err: any) {
      setCancelError(err?.message || 'An unexpected error occurred while cancelling the service.');
      setIsCancelling(false);
    }
  };

  // Playground resolver for active service
  const renderServicePlayground = () => {
    switch (service.id) {
      case 'ai':
        return <AiAgentPlayground />;
      case 'mobile':
        return <MobileAppPlayground />;
      case 'web':
        return <WebsiteStylerPlayground />;
      case 'cloud':
      case 'software':
        return <ApiClientPlayground />;
      case 'design':
        return <DesignSystemPlayground />;
      default:
        return <ConsultancyAdvisorPlayground />;
    }
  };

  // File download states (Identical to Workshop high-fidelity download system)
  const [downloadingItem, setDownloadingItem] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadSuccessNotice, setDownloadSuccessNotice] = useState<string | null>(null);
  const [lastDownloadedItem, setLastDownloadedItem] = useState<{ id: string; filename: string } | null>(null);

  const handleDownloadResource = async (fileName: string, customTitle?: string, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (downloadingItem) return;

    setDownloadingItem(fileName);
    setDownloadProgress(20);
    setDownloadSuccessNotice(null);

    const progressTimer = setInterval(() => {
      setDownloadProgress((prev) => (prev >= 85 ? 85 : prev + 15));
    }, 120);

    try {
      // 1. Fetch exact binary from backend endpoint
      const response = await fetch(`/api/services/download/${encodeURIComponent(fileName)}`);
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Received empty download buffer');
      }

      clearInterval(progressTimer);
      setDownloadProgress(95);

      // 2. Save binary blob into File Explorer
      triggerFileDownload(blob, fileName);

      setDownloadProgress(100);
      setLastDownloadedItem({ id: fileName, filename: fileName });
      setDownloadSuccessNotice(`"${fileName}" saved directly to your Downloads folder in File Explorer!`);
      setTimeout(() => setDownloadSuccessNotice(null), 10000);
    } catch (networkErr) {
      console.warn('Backend download endpoint fetch failed, falling back to local asset generator:', networkErr);
      try {
        await downloadServiceSpecPdf(fileName, customTitle || 'Verified Service Architecture Blueprint');

        clearInterval(progressTimer);
        setDownloadProgress(100);
        setLastDownloadedItem({ id: fileName, filename: fileName });
        setDownloadSuccessNotice(`"${fileName}" saved directly to your Downloads folder in File Explorer!`);
        setTimeout(() => setDownloadSuccessNotice(null), 10000);
      } catch (genErr) {
        console.error('All download methods failed:', genErr);
        clearInterval(progressTimer);
        setDownloadSuccessNotice(`Failed to generate "${fileName}". Please check your internet connection and try again.`);
      }
    } finally {
      clearInterval(progressTimer);
      setTimeout(() => {
        setDownloadingItem(null);
        setDownloadProgress(0);
      }, 800);
    }
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedName || !feedEmail || !feedExperience) return;

    const feedbackItem = {
      id: Date.now().toString(),
      serviceId: service.id,
      serviceTitle: service.title,
      name: feedName,
      email: feedEmail,
      role: feedRole,
      rating: feedRating,
      experience: feedExperience,
      timestamp: new Date().toLocaleDateString()
    };

    // Save to local storage feedback collection
    const existing = JSON.parse(localStorage.getItem('scoders_feedbacks') || '[]');
    localStorage.setItem('scoders_feedbacks', JSON.stringify([feedbackItem, ...existing]));

    setFeedbackSuccess(true);
    setFeedExperience('');
    setTimeout(() => setFeedbackSuccess(false), 3000);
  };

  return (
    <div className="space-y-4 sm:space-y-6 text-white font-sans max-w-7xl mx-auto pb-6">
      {/* 1. TOP LIFECYCLE STATUS BANNER (COMPACT & RESPONSIVE) */}
      <div className="bg-[#25d366]/10 border border-[#25d366]/30 px-4 py-3 sm:px-6 sm:py-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#25d366] animate-pulse shrink-0" />
          <span className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-[#25d366]">
            PROJECT LIFE-CYCLE ACTIVE
          </span>
          <span className="text-gray-500 text-xs hidden md:inline">•</span>
          <span className="text-xs text-gray-300 hidden md:inline truncate">
            Budget: <strong className="text-white">{regInfo.budget || 'TBD'}</strong> • Timeline: <strong className="text-white">{regInfo.timeline || 'TBD'}</strong> • Direct 1-on-1 sprint coordination with S-CODERS Lead Developers
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {regInfo?.key && regInfo.key !== 'ENTER-KEY-TO-VERIFY' && (
            <button
              type="button"
              onClick={handleResendServiceWorkspaceEmail}
              disabled={resendingWorkspaceEmail}
              className="px-3.5 py-1.5 bg-white/10 hover:bg-brand-teal hover:text-brand-dark border border-white/15 text-white font-mono font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Resend Service confirmation email from scoders82@gmail.com"
            >
              <Mail className={`w-3.5 h-3.5 ${resendingWorkspaceEmail ? 'animate-pulse' : ''}`} />
              <span>{resendingWorkspaceEmail ? 'Sending Email...' : 'Resend Email'}</span>
            </button>
          )}
          <a
            href="https://chat.whatsapp.com/CgksCDeW7LnINcEvGwn7kK"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-1.5 bg-[#25D366] hover:bg-emerald-400 text-black font-mono font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-[#25D366]/20 cursor-pointer active:scale-95"
          >
            <MessageCircle className="w-3.5 h-3.5 text-black" />
            <span>Join WhatsApp Group</span>
          </a>
        </div>
      </div>

      {workspaceResendStatus && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-mono flex items-center justify-between gap-2 ${
            workspaceResendStatus.ok
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : 'bg-red-500/15 border-red-500/35 text-red-300'
          }`}
        >
          <span>{workspaceResendStatus.msg}</span>
          <button
            type="button"
            onClick={() => setWorkspaceResendStatus(null)}
            className="text-gray-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. DEVELOPERS SECTION - MATCHING IMAGE 1 DESIGN */}
      <div className="space-y-4">
        <div>
          <span className="text-xs sm:text-sm font-mono text-[#f87171] uppercase tracking-widest font-bold block mb-1">
            WHO'S RUNNING IT
          </span>
          <h3 className="text-3xl sm:text-4xl font-display font-extrabold text-white lowercase tracking-tight">
            your developers
          </h3>
          <p className="text-gray-300 text-xs sm:text-sm font-sans mt-1 leading-relaxed max-w-3xl">
            live with the people who built the product, direct 1-on-1 development for your registered project.
          </p>
        </div>
        
        {/* Developer Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1: Shreyas M. */}
          <div className="group relative bg-gradient-to-b from-[#181926]/90 to-[#0e1017]/95 border border-white/10 hover:border-[#f87171]/50 rounded-2xl p-6 transition-all duration-300 shadow-xl hover:shadow-[#f87171]/10 flex flex-col justify-between overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#f87171] to-transparent opacity-40 group-hover:opacity-100 transition-opacity" />

            <div className="space-y-4">
              {/* Identity Header */}
              <div className="flex items-start gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden border-2 border-[#f87171]/60 bg-[#f87171]/10 shadow-lg shadow-[#f87171]/20">
                    <img 
                      src={getLeaderPhoto('shreyas')} 
                      alt="Shreyas M." 
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const t = e.currentTarget as HTMLImageElement;
                        if (!t.src.endsWith('/founder.jpg')) t.src = '/founder.jpg';
                      }}
                    />
                  </div>
                  <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#0e1017]" title="Active" />
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight group-hover:text-[#f87171] transition-colors truncate">
                    Shreyas M.
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="px-2 py-0.5 rounded-md bg-[#f87171]/15 text-[#f87171] border border-[#f87171]/30 text-[10px] font-mono font-bold uppercase tracking-wider">
                      Founder & CEO
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-gray-400 mt-1 truncate">
                    Architecture · Production AI
                  </p>
                </div>
              </div>

              {/* Bio Description */}
              <p className="text-gray-300 text-xs sm:text-sm font-sans leading-relaxed">
                Founder of S-CODERS (Bharat Tech Developers). Shipped multiple production systems and AI agents. Direct 1-on-1 architecture alignment, project coordination, and custom software delivery.
              </p>
            </div>

            {/* Social & Contact Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-4 mt-4 border-t border-white/10">
              <a
                href="https://github.com/Shreyas-73"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/30 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Github className="w-3.5 h-3.5 text-white" />
                <span>GitHub</span>
              </a>
              <a
                href="https://www.linkedin.com/in/shreyas-shreyas-97187638b?utm_source=share_via&utm_content=profile&utm_medium=member_android"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0077b5]/10 hover:bg-[#0077b5]/20 border border-[#0077b5]/30 hover:border-[#0077b5]/60 rounded-xl text-[#38bdf8] hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Linkedin className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>LinkedIn</span>
              </a>
              <a
                href="tel:+918310463417"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-brand-teal/20 border border-brand-teal/30 hover:border-brand-teal/60 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Phone className="w-3.5 h-3.5 text-brand-teal" />
                <span>+91 83104 63417</span>
              </a>
              <a
                href="https://WA.me/918310463417"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 hover:border-[#25D366]/50 rounded-xl text-emerald-300 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                <span>WhatsApp</span>
              </a>
              <a
                href="mailto:scoders82@gmail.com"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-brand-teal/20 border border-white/10 hover:border-brand-teal/40 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Mail className="w-3.5 h-3.5 text-brand-teal" />
                <span>Email</span>
              </a>
            </div>
          </div>

          {/* Card 2: Lokesh A. */}
          <div className="group relative bg-gradient-to-b from-[#181926]/90 to-[#0e1017]/95 border border-white/10 hover:border-purple-500/50 rounded-2xl p-6 transition-all duration-300 shadow-xl hover:shadow-purple-500/10 flex flex-col justify-between overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-purple-500 to-transparent opacity-40 group-hover:opacity-100 transition-opacity" />

            <div className="space-y-4">
              {/* Identity Header */}
              <div className="flex items-start gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden border-2 border-purple-500/60 bg-purple-500/10 shadow-lg shadow-purple-500/20">
                    <img 
                      src={getLeaderPhoto('lokesh')} 
                      alt="Lokesh A." 
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const t = e.currentTarget as HTMLImageElement;
                        if (!t.src.endsWith('/cofounder.jpg')) t.src = '/cofounder.jpg';
                      }}
                    />
                  </div>
                  <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#0e1017]" title="Active" />
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight group-hover:text-purple-400 transition-colors truncate">
                    Lokesh A.
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px] font-mono font-bold uppercase tracking-wider">
                      Co-Founder
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-gray-400 mt-1 truncate">
                    Vibe Coding · AI Labs · Prototyping
                  </p>
                </div>
              </div>

              {/* Bio Description */}
              <p className="text-gray-300 text-xs sm:text-sm font-sans leading-relaxed">
                Co-Founder, S-CODERS (Bharat Tech Developers). Specializes in rapid prototyping, prompt engineering, smart workflow automations, and practical product innovation.
              </p>
            </div>

            {/* Social & Contact Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-4 mt-4 border-t border-white/10">
              <a
                href="https://github.com/lokeee1307-source"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/30 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Github className="w-3.5 h-3.5 text-white" />
                <span>GitHub</span>
              </a>
              <a
                href="https://www.linkedin.com/in/lokesh-a-281069404"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0077b5]/10 hover:bg-[#0077b5]/20 border border-[#0077b5]/30 hover:border-[#0077b5]/60 rounded-xl text-[#38bdf8] hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Linkedin className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>LinkedIn</span>
              </a>
              <a
                href="tel:+918880901476"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-brand-teal/20 border border-brand-teal/30 hover:border-brand-teal/60 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Phone className="w-3.5 h-3.5 text-brand-teal" />
                <span>+91 88809 01476</span>
              </a>
              <a
                href="https://WA.me/918880901476"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 hover:border-[#25D366]/50 rounded-xl text-emerald-300 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                <span>WhatsApp</span>
              </a>
              <a
                href="mailto:scoders82@gmail.com"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-brand-teal/20 border border-white/10 hover:border-brand-teal/40 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Mail className="w-3.5 h-3.5 text-brand-teal" />
                <span>Email</span>
              </a>
            </div>
          </div>

          {/* Card 3: Bhuvan M. */}
          <div className="group relative bg-gradient-to-b from-[#181926]/90 to-[#0e1017]/95 border border-white/10 hover:border-brand-teal/50 rounded-2xl p-6 transition-all duration-300 shadow-xl hover:shadow-brand-teal/10 flex flex-col justify-between overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-brand-teal to-transparent opacity-40 group-hover:opacity-100 transition-opacity" />

            <div className="space-y-4">
              {/* Identity Header */}
              <div className="flex items-start gap-4">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden border-2 border-brand-teal/60 bg-brand-teal/10 shadow-lg shadow-brand-teal/20">
                    <img 
                      src={getLeaderPhoto('bhuvan')} 
                      alt="Bhuvan M." 
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const t = e.currentTarget as HTMLImageElement;
                        if (!t.src.endsWith('/techlead.jpg') && !t.src.endsWith('/bhuvan.jpg')) t.src = '/techlead.jpg';
                      }}
                    />
                  </div>
                  <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#0e1017]" title="Active" />
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight group-hover:text-brand-teal transition-colors truncate">
                    Bhuvan M.
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="px-2 py-0.5 rounded-md bg-brand-teal/15 text-brand-teal border border-brand-teal/30 text-[10px] font-mono font-bold uppercase tracking-wider">
                      Tech Lead
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-gray-400 mt-1 truncate">
                    Full-Stack · UI/UX · Platform
                  </p>
                </div>
              </div>

              {/* Bio Description */}
              <p className="text-gray-300 text-xs sm:text-sm font-sans leading-relaxed">
                Tech Lead at S-CODERS. Full-Stack Developer & UI/UX enthusiast. Architected and developed the complete S-CODERS digital platform, responsive web applications, and interactive user experiences.
              </p>
            </div>

            {/* Contact Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-4 mt-4 border-t border-white/10">
              <a
                href="https://github.com/Gowda487"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/30 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Github className="w-3.5 h-3.5 text-white" />
                <span>GitHub</span>
              </a>
              <a
                href="https://www.linkedin.com/in/bhuvan-m-102835326/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0077b5]/10 hover:bg-[#0077b5]/20 border border-[#0077b5]/30 hover:border-[#0077b5]/60 rounded-xl text-[#38bdf8] hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Linkedin className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>LinkedIn</span>
              </a>
              <a
                href="tel:+916363905989"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-brand-teal/20 border border-brand-teal/30 hover:border-brand-teal/60 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Phone className="w-3.5 h-3.5 text-brand-teal" />
                <span>+91 63639 05989</span>
              </a>
              <a
                href="https://wa.me/916363905989"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 border-[#25D366]/50 rounded-xl text-emerald-300 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                <span>WhatsApp</span>
              </a>
              <a
                href="mailto:scoders82@gmail.com"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-brand-teal/20 border border-white/10 hover:border-brand-teal/40 rounded-xl text-gray-200 hover:text-white text-xs font-mono transition-all cursor-pointer shadow-sm"
              >
                <Mail className="w-3.5 h-3.5 text-brand-teal" />
                <span>Email</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 2. HIGH-FIDELITY SERVICE WORKSPACE TABBED CONTAINER (EXACT MATCH TO WORKSHOP DESIGN) */}
      <div className="bg-brand-dark/60 border border-white/10 rounded-3xl overflow-hidden shadow-xl mt-2">
        {/* Tab Headers */}
        <div className="grid grid-cols-3 bg-brand-dark/90 border-b border-white/10 p-1.5 sm:p-2">
          {[
            { id: 'discussion', label: 'Live Discussion', icon: MessageCircle },
            { id: 'sandbox', label: 'Interactive Prototype', icon: Code },
            { id: 'resources', label: 'Downloads Locker', icon: Download },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`py-3 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-mono font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === t.id
                  ? 'bg-brand-teal text-brand-dark shadow-md font-extrabold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <t.icon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.id === 'discussion' ? 'Chat' : t.id === 'sandbox' ? 'Prototype' : 'Files'}</span>
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        <div className="p-3 sm:p-6 min-h-[480px]">
          {/* TAB 1: INTERACTIVE PROTOTYPE SANDBOX */}
          {activeTab === 'sandbox' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-gray-400 pb-2 border-b border-white/10">
                <span className="font-semibold text-gray-300">{service.title} Live Prototype Simulator</span>
                <span className="text-brand-teal font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-brand-teal animate-pulse" />
                  Prototype Active
                </span>
              </div>
              {renderServicePlayground()}
            </div>
          )}

          {/* TAB 2: PROGRESS FILES & SPEC PDFS */}
          {activeTab === 'resources' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/10">
                <div>
                  <span className="text-xs font-mono text-gray-400 uppercase tracking-widest block font-bold">
                    Engineering Deliverables & Spec PDFs
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Documentation Binaries (Direct OS File Explorer Download)
                  </span>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                Whenever you log in with your key, the verified architecture blueprints, UI wireframes, and database specifications generated by S-CODERS are available for direct download into your system's File Explorer.
              </p>

              {/* File Explorer Instructions Tip */}
              <div className="p-4 bg-white/5 border border-white/10 rounded-2xl text-xs font-mono text-gray-300 space-y-2.5">
                <div className="flex items-center gap-2 text-brand-teal font-bold text-xs uppercase tracking-wider">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>File Explorer & Downloads Guide</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] leading-relaxed">
                  <div className="p-2.5 bg-black/40 border border-white/5 rounded-xl flex items-start gap-2">
                    <span className="text-brand-teal font-bold shrink-0">1.</span>
                    <span>Your file downloads directly into your operating system's <code className="text-brand-teal bg-white/10 px-1 py-0.5 rounded">Downloads</code> folder in File Explorer / Finder.</span>
                  </div>
                  <div className="p-2.5 bg-black/40 border border-white/5 rounded-xl flex items-start gap-2">
                    <span className="text-brand-teal font-bold shrink-0">2.</span>
                    <span>In File Explorer, open <code className="text-cyan-300 bg-white/10 px-1 py-0.5 rounded">Downloads</code> or press <kbd className="text-white font-bold bg-white/10 px-1.5 py-0.5 rounded border border-white/20">Ctrl + J</kbd> in your browser.</span>
                  </div>
                  <div className="p-2.5 bg-black/40 border border-white/5 rounded-xl flex items-start gap-2">
                    <span className="text-brand-teal font-bold shrink-0">3.</span>
                    <span>Click <strong className="text-brand-teal">Open</strong> to preview documents immediately in your browser tab.</span>
                  </div>
                </div>
              </div>

              {/* Download Success Banner */}
              {downloadSuccessNotice && (
                <div className="p-3.5 bg-emerald-500/15 border border-emerald-500/40 rounded-2xl text-emerald-300 text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-emerald-500/10">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-semibold">{downloadSuccessNotice}</span>
                  </div>
                  {lastDownloadedItem && (
                    <a
                      href={`/api/services/view/${encodeURIComponent(lastDownloadedItem.id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-emerald-400 text-black hover:bg-emerald-300 font-bold rounded-lg transition-all text-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0 shadow-sm"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Open / View in Browser</span>
                    </a>
                  )}
                </div>
              )}

              {/* 4 Specification Files Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { id: 'Project_Architecture_Spec.pdf', title: 'Project Architecture Blueprint', desc: 'Tech stack flow, system diagram & parameters', size: '1.8 MB', filename: 'Project_Architecture_Spec.pdf' },
                  { id: 'Interactive_UI_Mockups_v1.pdf', title: 'Interactive UI Mockups & Flows', desc: 'High fidelity wireframes & layout templates', size: '4.5 MB', filename: 'Interactive_UI_Mockups_v1.pdf' },
                  { id: 'Database_Schema_Spec.pdf', title: 'Relational Database Schema Spec', desc: 'PostgreSQL structures, attributes & indices', size: '1.2 MB', filename: 'Database_Schema_Spec.pdf' },
                  { id: 'AI_Agent_Logic_Flowchart.pdf', title: 'AI Agent & Routing Logic Flowchart', desc: 'Structured chain-of-thought routing blueprint', size: '2.4 MB', filename: 'AI_Agent_Logic_Flowchart.pdf' }
                ].map((file) => (
                  <div key={file.id} className="p-4 bg-brand-dark/70 border border-white/10 hover:border-brand-teal/30 rounded-2xl flex flex-col justify-between gap-3 text-left transition-all group">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="block text-sm font-bold text-white group-hover:text-brand-teal transition-colors truncate">{file.title}</span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-white/10 text-gray-300 shrink-0">{file.size}</span>
                      </div>
                      <span className="block text-xs text-gray-400 truncate mt-1">{file.desc}</span>
                      <span className="block text-[10px] text-gray-500 font-mono mt-1 truncate">{file.filename}</span>
                    </div>

                    <div className="pt-2 border-t border-white/5 flex items-center gap-2">
                      {downloadingItem === file.id ? (
                        <div className="w-full space-y-1 font-mono text-left">
                          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <div className="h-full bg-brand-teal transition-all duration-200" style={{ width: `${downloadProgress}%` }} />
                          </div>
                          <div className="flex justify-between text-[10px] text-brand-teal font-bold">
                            <span>Saving...</span>
                            <span>{downloadProgress}%</span>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={(e) => handleDownloadResource(file.id, file.title, e)}
                            disabled={downloadingItem !== null}
                            className="flex-1 px-3 py-2 bg-brand-teal/15 hover:bg-brand-teal hover:text-brand-dark text-brand-teal rounded-xl transition-all cursor-pointer border border-brand-teal/30 hover:border-brand-teal flex items-center justify-center gap-1.5 font-mono text-xs font-bold disabled:opacity-50 shadow-sm"
                            title={`Download ${file.title} directly into File Explorer`}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </button>

                          <a
                            href={`/api/services/view/${encodeURIComponent(file.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white rounded-xl transition-all cursor-pointer border border-white/10 flex items-center gap-1.5 font-mono text-xs shadow-sm"
                            title={`Open ${file.title} directly in new tab`}
                          >
                            <Eye className="w-3.5 h-3.5 text-brand-teal" />
                            <span>Open</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Master Download All ZIP Bundle Button */}
              <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-xs font-mono text-gray-400">
                  Need all specifications at once?
                </span>
                <button
                  type="button"
                  onClick={(e) => handleDownloadResource('scoders_service_project_specs_bundle.zip', 'Service Specs Complete Bundle', e)}
                  disabled={downloadingItem !== null}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-mono text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/20 shadow-sm"
                  title="Download entire specification bundle in ZIP format"
                >
                  <Download className="w-4 h-4 text-brand-teal" />
                  <span>Download All Specs (ZIP Bundle)</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: LIVE DISCUSSION (WHATSAPP-STYLE FULL-WIDTH SPACIOUS CHAT) */}
          {activeTab === 'discussion' && (
            <ServiceChatRoom
              activeService={service}
              activeRegInfo={regInfo}
              isRegistered={true}
              isAdmin={isAdmin}
              currentUser={currentUser}
            />
          )}
        </div>
      </div>

      {/* 4. FULL WIDTH BOTTOM SECTION: FEEDBACK FORM (SPACIOUS & PROMINENT) */}
      <div className="border-t border-white/10 pt-8 mt-4">
        <div className="bg-[#121422] border border-white/10 rounded-3xl p-6 sm:p-10 shadow-2xl">
          <div className="flex flex-col items-center text-center max-w-xl mx-auto mb-8">
            <h4 className="text-xs sm:text-sm font-mono text-brand-teal uppercase tracking-widest font-bold mb-1.5">
              WE VALUE YOUR EXPERIENCE
            </h4>
            <h3 className="text-2xl sm:text-3xl font-display font-black text-white">
              Client Service Feedback Form
            </h3>
            <p className="text-gray-300 text-sm mt-2 leading-relaxed">
              Please share your honest ratings and suggestions with us. We utilize this loop to constantly optimize our Custom Engineering workflows!
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-mono text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{autoSaveStatus === 'saving' ? 'Auto-saving client details...' : 'Auto-Save Active: All client details saved automatically'}</span>
            </div>
          </div>

          <form onSubmit={handleFeedbackSubmit} className="space-y-5 font-sans text-left max-w-4xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-mono text-gray-400 uppercase tracking-widest mb-2 font-semibold">Full Name *</label>
                <input
                  type="text"
                  required
                  value={feedName}
                  onChange={(e) => setFeedName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full bg-brand-dark/70 border border-white/15 rounded-xl px-4 py-3.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-teal transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-400 uppercase tracking-widest mb-2 font-semibold">Email Address *</label>
                <input
                  type="email"
                  required
                  value={feedEmail}
                  onChange={(e) => setFeedEmail(e.target.value)}
                  placeholder="e.g. email@btd.in"
                  className="w-full bg-brand-dark/70 border border-white/15 rounded-xl px-4 py-3.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-teal transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-400 uppercase tracking-widest mb-2 font-semibold">Your Role / College *</label>
                <input
                  type="text"
                  required
                  value={feedRole}
                  onChange={(e) => setFeedRole(e.target.value)}
                  placeholder="e.g. SDE-1 / College Student"
                  className="w-full bg-brand-dark/70 border border-white/15 rounded-xl px-4 py-3.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-teal transition-all"
                />
              </div>
            </div>

            {/* Rating select (glowing stars 1to5) */}
            <div>
              <label className="block text-xs font-mono text-gray-400 uppercase tracking-widest mb-2 font-semibold">Rating Stars (1 to 5) *</label>
              <div className="flex items-center gap-3 bg-brand-dark/60 border border-white/10 p-3.5 rounded-2xl w-fit">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setFeedRating(star)}
                    className="p-1.5 cursor-pointer transition-transform active:scale-90 hover:scale-110"
                  >
                    <Star className={`w-7 h-7 transition-all ${
                      star <= feedRating ? 'text-amber-400 fill-amber-400 filter drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]' : 'text-gray-600'
                    }`} />
                  </button>
                ))}
                <span className="text-sm font-mono font-bold text-gray-300 ml-2">({feedRating}/5 Stars)</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-400 uppercase tracking-widest mb-2 font-semibold">Describe Your Feedback / Experience *</label>
              <textarea
                required
                rows={4}
                value={feedExperience}
                onChange={(e) => setFeedExperience(e.target.value)}
                placeholder="How was your experience working with S-CODERS? Highlight the speed, quality, and coordination."
                className="w-full bg-brand-dark/70 border border-white/15 rounded-2xl px-4 py-3.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-teal transition-all resize-none leading-relaxed"
              />
            </div>

            <button
              type="submit"
              className="w-full py-4 bg-brand-teal hover:bg-white text-brand-dark font-display font-extrabold text-sm uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-lg shadow-brand-teal/20 active:scale-95"
            >
              Submit Client Feedback Form
            </button>

            {feedbackSuccess && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-[#25d366]/15 border border-[#25d366]/30 text-[#25d366] text-sm font-mono font-bold text-center rounded-2xl"
              >
                ✓ Feedback submitted successfully! S-CODERS team appreciates your precious thoughts.
              </motion.div>
            )}
          </form>
        </div>
      </div>

      {/* 5. Bottom Action Bar: Auto-Save Status, Cancel Service, Save, and Close */}
      <div className="p-4 sm:p-5 bg-brand-dark/90 border border-white/10 rounded-2xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gray-400 font-sans flex items-center gap-2">
            <span>💡</span>
            <span>Live sandboxed prototype for {service.title}.</span>
          </p>
          <span className={`text-[11px] font-mono flex items-center gap-1.5 ${autoSaveStatus === 'error' ? 'text-red-400' : 'text-emerald-400'}`}>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {autoSaveStatus === 'saving'
                ? 'Saving to Database...'
                : autoSaveStatus === 'error'
                  ? (saveErrorMsg || 'Database save error')
                  : 'Saved to Database'}
            </span>
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCancelError(null);
              setShowCancelConfirm(true);
            }}
            className="flex-1 py-3 px-4 bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/35 hover:border-red-500 text-xs font-mono font-bold uppercase rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Cancel Service</span>
          </button>

          <button
            type="button"
            onClick={handleManualSave}
            className="flex-1 py-3 px-4 bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-mono font-bold uppercase rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            {manualSaveFlash ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Saved!</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-brand-teal" />
                <span>Save</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCloseWorkspace}
            className="flex-1 py-3 px-4 bg-brand-teal hover:bg-white text-brand-dark text-xs font-display font-bold uppercase rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-brand-teal/20 transition-all cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Confirmation Pop-Up Modal for Permanent Service Cancellation */}
      <AnimatePresence>
        {showCancelConfirm && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { if (!isCancelling) setShowCancelConfirm(false); }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 12 }}
              className="relative z-10 w-full max-w-lg bg-[#121422] border border-red-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 text-left"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 shrink-0">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-red-400 uppercase tracking-widest font-bold block">
                      Permanent Service Cancellation
                    </span>
                    <h3 className="text-lg sm:text-xl font-display font-extrabold text-white leading-tight">
                      Cancel "{service.title}"?
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => setShowCancelConfirm(false)}
                  className="p-1.5 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                  title="Close warning"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-red-500/10 border border-red-500/25 rounded-2xl p-4 space-y-3 text-xs sm:text-sm text-gray-200 leading-relaxed">
                <p className="text-gray-100 leading-relaxed">
                  Are you sure you want to cancel this order/registration? Once you confirm the cancellation, your order/registration and associated information will be permanently deleted from our database. Please note that if you cancel by mistake or intentionally, you will be solely responsible for your decision. S-CODERS and its team will not be held responsible for cancellations made by you. Do you wish to proceed?
                </p>
                <p className="text-[11px] font-mono text-red-300 pt-1 border-t border-red-500/20">
                  Order Key: <span className="text-white font-bold">{regInfo.key}</span> • Permanent database removal cannot be undone.
                </p>
              </div>

              {cancelError && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-mono">
                  {cancelError}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => setShowCancelConfirm(false)}
                  className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-mono text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                >
                  Go Back
                </button>
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={handleConfirmCancelService}
                  className="flex-1 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isCancelling ? 'Deleting Order...' : 'Confirm Cancellation'}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
