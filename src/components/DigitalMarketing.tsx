import React, { useState, useRef } from 'react';
import {
  TrendingUp, Sparkles, Users, Globe, Video, Mail,
  Search, BarChart3, Bot, CheckCircle2, ArrowRight,
  Copy, Check, Laptop, FileText,
  Award, Shield, RefreshCw, AlertCircle, Play, RotateCcw,
  ExternalLink, Upload, X, Paperclip
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DatabaseEngine } from '../utils/dbEngine';
import { AppUser } from '../types';
import { buildPublicShareUrl } from '../utils/shareUrl';

interface DigitalMarketingProps {
  onNavigate?: (view: string) => void;
}

interface UploadedDmDocument {
  id: string;
  name: string;
  size: number;
  sizeLabel: string;
  mimeType: string;
  uploadedAt: string;
  dataUrl?: string;
  objectUrl?: string;
}

const formatFileBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const ALL_MARKETING_OBJECTIVES = [
  'Increase brand awareness',
  'Increase Instagram followers',
  'Increase website traffic',
  'Generate business leads',
  'Increase product sales',
  'Generate WhatsApp enquiries',
  'Improve Google search rankings',
  'Increase local customers',
  'Promote a new product',
  'Promote a new business',
  'Improve customer engagement',
  'Build a professional brand identity',
  'Increase app downloads',
  'Promote workshops, events or services',
  'Improve customer retention',
];

const BRAND_IDENTITY_OPTIONS = [
  'Professional and corporate',
  'Modern and minimal',
  'Luxury and premium',
  'Creative and colourful',
  'Youth-oriented',
  'Technology-focused',
  'Traditional and cultural',
];

const PREFERRED_PLATFORM_OPTIONS = [
  'Instagram',
  'Facebook',
  'Google Ads',
  'SEO / Google Search',
  'YouTube',
  'LinkedIn',
  'WhatsApp Business',
  'Email Marketing',
  'Influencer Marketing',
];

const CONTENT_TYPE_OPTIONS = [
  'Daily posts',
  'Reels',
  'Stories',
  'YouTube Shorts',
  'Educational content',
  'Customer testimonials',
  'Carousel infographics',
  'Paid video ads',
  'Blog / SEO articles',
  'Email newsletters',
];

const createEmptyDmFormData = () => ({
  // 1. Basic Client Information
  clientName: '',
  email: '',
  phone: '',
  whatsappNumber: '',
  company: '',
  designation: '',
  clientLocation: '',
  websiteUrl: '',

  // 2. Business Information Q&A
  businessType: '',
  businessStage: '',
  yearAndTeamSize: '',
  coreOfferings: '',
  businessDescription: '',
  businessUsp: '',
  currentMarketReach: '',
  businessProfileDocs: [] as UploadedDmDocument[],

  // 3. Digital Presence & Social Media Accounts
  platformsUsed: [] as string[],
  socialInstagram: '',
  socialFacebook: '',
  socialLinkedIn: '',
  socialYouTube: '',
  socialGoogleBusiness: '',
  topCustomerPlatform: '',
  followerCount: '',
  publishesContentRegularly: '',
  previouslyHiredAgency: '',
  previousAgencyDetails: '',
  runningPaidAds: '',
  digitalPresenceDocs: [] as UploadedDmDocument[],

  // 4. Marketing Objectives
  selectedObjectives: [] as string[],
  primaryObjective: '',
  secondaryObjective: '',
  expectedResults: '',
  targetCompletionDate: '',
  preferredPlatforms: [] as string[],

  // 5. Target Audience Information
  targetAgeGroup: '',
  targetGender: '',
  targetLocation: '',
  targetCountry: '',
  targetAudience: '',
  customerIncomeRange: '',
  customerInterests: '',
  customerLanguage: '',
  customerType: '',
  idealCustomerDesc: '',
  problemSolved: '',
  whyChooseUs: '',
  purchaseMotivation: '',

  // 6. Branding & Creative Preferences + Asset Uploads
  brandName: '',
  brandTagline: '',
  brandColors: '',
  fontPreferences: '',
  preferredDesignStyle: '',
  brandIdentityType: '',
  competitorReferences: '',
  contentLanguage: '',
  logoFiles: [] as UploadedDmDocument[],
  brandGuidelinesFiles: [] as UploadedDmDocument[],
  productImagesFiles: [] as UploadedDmDocument[],
  companyPhotosFiles: [] as UploadedDmDocument[],
  teamPhotosFiles: [] as UploadedDmDocument[],
  promoVideosFiles: [] as UploadedDmDocument[],
  promoVideosLink: '',
  previousAdDesignsFiles: [] as UploadedDmDocument[],

  // 7. Advertisement & Marketing Budget
  budgetCategory: '',
  monthlyBudget: '',
  budgetSocialMedia: '',
  budgetGoogleAds: '',
  budgetMetaAds: '',
  budgetInfluencer: '',
  budgetContentProduction: '',
  budgetSeo: '',
  budgetOtherCampaigns: '',
  preferredPackage: '',
  campaignDuration: '',
  expectedCpl: '',
  expectedSalesTarget: '',
  adSpendApprover: '',

  // 8. Competitor Information
  competitor1Name: '',
  competitor1Website: '',
  competitor1Instagram: '',
  competitor1Facebook: '',
  competitor1LinkedIn: '',
  competitor1YouTube: '',
  otherCompetitors: '',
  competitorLikes: '',
  competitorDislikes: '',
  businessDifferentiator: '',
  competitorDocsFiles: [] as UploadedDmDocument[],

  // 9. Content & Communication Preferences
  postingFrequency: '',
  preferredCommChannel: '',
  whatsappContact: '',
  emailContact: '',
  reportingFrequency: '',
  selectedContentTypes: [] as string[],
  contentCalendarDocsFiles: [] as UploadedDmDocument[],

  // 10. Legal Permissions & Agreements
  authorizedSignatoryName: '',
  legalAuthDocsFiles: [] as UploadedDmDocument[],
  permManageAccounts: false,
  permPublishContent: false,
  permUseAssets: false,
  permBudgetApproval: false,
  agreeServiceCharges: false,
  agreePaymentTerms: false,
  agreeOwnershipTerms: false,
  agreePrivacyConsent: false,
  agreeRefundPolicy: false,
  agreeLegalClaims: false,
});

interface DocumentUploadFieldProps {
  label: string;
  hint: string;
  accept: string;
  multiple?: boolean;
  files: UploadedDmDocument[];
  onChange: (nextFiles: UploadedDmDocument[]) => void;
}

function DocumentUploadField({ label, hint, accept, multiple = false, files, onChange }: DocumentUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const processed: UploadedDmDocument[] = await Promise.all(
      Array.from(fileList).map(async (file) => {
        const isSmallInline = file.size <= 300 * 1024 && !file.type.startsWith('video/');
        let dataUrl: string | undefined;
        if (isSmallInline) {
          dataUrl = await new Promise<string | undefined>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
            reader.onerror = () => resolve(undefined);
            reader.readAsDataURL(file);
          });
        }
        let objectUrl: string | undefined;
        try {
          if (file.type.startsWith('image/')) {
            objectUrl = URL.createObjectURL(file);
          }
        } catch {}

        return {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          sizeLabel: formatFileBytes(file.size),
          mimeType: file.type || 'application/octet-stream',
          uploadedAt: new Date().toISOString(),
          dataUrl,
          objectUrl,
        };
      })
    );

    if (multiple) {
      onChange([...files, ...processed].slice(0, 12));
    } else {
      onChange(processed.slice(0, 1));
    }
    e.target.value = '';
  };

  return (
    <div className="bg-brand-dark/70 border border-white/10 rounded-2xl p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono text-gray-200 uppercase tracking-wider font-semibold">{label}</p>
          <p className="text-[11px] text-gray-400 font-sans mt-0.5">{hint}</p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="px-3.5 py-2 bg-brand-teal/15 hover:bg-brand-teal/25 border border-brand-teal/40 text-brand-teal rounded-xl text-[11px] font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{multiple ? 'Upload Files' : files.length > 0 ? 'Replace File' : 'Upload Document'}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFilesSelected}
          className="hidden"
        />
      </div>

      {files.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {files.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-brand-card/70 border border-brand-teal/25"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {(f.objectUrl || (f.dataUrl && f.mimeType.startsWith('image/'))) ? (
                  <img
                    src={f.objectUrl || f.dataUrl}
                    alt={f.name}
                    className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal shrink-0">
                    <Paperclip className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-white font-sans truncate">{f.name}</p>
                  <p className="text-[10px] font-mono text-gray-400">{f.sizeLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange(files.filter((item) => item.id !== f.id))}
                className="p-1.5 text-gray-400 hover:text-red-400 rounded-lg hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                title="Remove uploaded file"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DigitalMarketing({ onNavigate }: DigitalMarketingProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'services' | 'ai-tools' | 'ecosystem-dashboard' | 'apply'>('overview');
  const [activeAiTool, setActiveAiTool] = useState<'advisor' | 'competitor' | 'studio' | 'simulator' | 'multilang'>('advisor');

  // Flipping cards state for Services tab
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});

  const toggleCardFlip = (idx: number) => {
    setFlippedCards(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Live Gemini AI Execution States
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAdvisorResult, setAiAdvisorResult] = useState<string | null>(null);
  const [competitorResult, setCompetitorResult] = useState<string | null>(null);
  const [contentStudioResult, setContentStudioResult] = useState<string | null>(null);
  const [simulatorResult, setSimulatorResult] = useState<string | null>(null);
  const [multilangResult, setMultilangResult] = useState<string | null>(null);

  // Inputs for live AI tools
  const [advisorInput, setAdvisorInput] = useState({ businessType: 'B2B SaaS', monthlyBudget: '75000', primaryObjective: 'Generate leads' });
  const [competitorInput, setCompetitorInput] = useState({ competitorName: 'TechScale Inc', competitorWebsite: 'https://techscale.example.com' });
  const [contentInput, setContentInput] = useState({ brandName: 'S-CODERS', contentType: 'Instagram Reel & Caption', topic: 'Automating multi-agent workflows' });
  const [simulatorInput, setSimulatorInput] = useState({ budget: '60000', duration: '30 Days', objective: 'Lead Generation' });
  const [multilangInput, setMultilangInput] = useState({ text: 'Grow your business with S-CODERS custom AI agents and performance marketing.', targetLanguage: 'Kannada' });

  const executeAiToolRequest = async (tool: string, payload: any) => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch(`/api/digital-marketing/${tool}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        if (tool === 'ai-advisor') setAiAdvisorResult(data.analysis);
        if (tool === 'competitor-audit') setCompetitorResult(data.audit);
        if (tool === 'content-studio') setContentStudioResult(data.content);
        if (tool === 'campaign-simulator') setSimulatorResult(data.simulation);
        if (tool === 'multilang-generator') setMultilangResult(data.translation);
      } else {
        setAiError(data.error || 'AI generation failed. Please try again.');
      }
    } catch (err) {
      console.error('AI tool request error:', err);
      setAiError('Network error connecting to AI service.');
    } finally {
      setAiLoading(false);
    }
  };

  // Security & Consent Management State in Dashboard
  const [consentGranted, setConsentGranted] = useState(true);
  const [dataRetentionDays, setDataRetentionDays] = useState('365');
  const [auditLogs] = useState([
    { id: 'log-1', timestamp: '2026-11-28 14:32 IST', action: 'Secure OAuth Token Handshake (Meta Ads API)', status: 'Verified' },
    { id: 'log-2', timestamp: '2026-11-28 12:15 IST', action: 'Automated Daily Report & Invoice Generated', status: 'Delivered' },
    { id: 'log-3', timestamp: '2026-11-27 09:45 IST', action: 'Client Consent Protocol & DPDP Compliance Check', status: 'Active' }
  ]);

  // 10-Step Application Form State
  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resendingDmEmail, setResendingDmEmail] = useState(false);
  const [resendDmStatus, setResendDmStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [successResult, setSuccessResult] = useState<{
    uniqueCode: string;
    clientName: string;
    email: string;
    validUntil?: string;
    deduplicated?: boolean;
    emailSent?: boolean;
    realEmailDelivered?: boolean;
    deliveryMode?: string;
    previewUrl?: string;
    emailError?: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [formData, setFormData] = useState(createEmptyDmFormData);

  const handleCheckboxToggle = (field: string, val: string) => {
    setFormData((prev: any) => {
      const list = Array.isArray(prev[field]) ? [...prev[field]] : [];
      const index = list.indexOf(val);
      if (index > -1) {
        list.splice(index, 1);
      } else {
        list.push(val);
      }
      return { ...prev, [field]: list };
    });
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (!formData.clientName.trim()) return 'Please enter your Full Name.';
      const cleanEmail = formData.email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return 'Please enter a valid Gmail / Email address so we can send your confirmation email.';
      }
      if (!formData.phone.trim()) return 'Please enter your Phone number.';
      if (!formData.company.trim()) return 'Please enter your Company / Brand Name.';
      if (!formData.designation.trim()) return 'Please enter your Designation.';
    }
    if (targetStep === 2) {
      if (!formData.businessType.trim()) return 'Please enter your Business Type / Industry.';
      if (!formData.businessStage.trim()) return 'Please select or enter your Business Stage.';
      if (!formData.coreOfferings.trim()) return 'Please describe your Core Offerings & Products.';
      if (!formData.businessDescription.trim()) return 'Please describe what your company or brand does.';
    }
    if (targetStep === 3) {
      if (formData.platformsUsed.length === 0) {
        return 'Please select at least one social media platform option (or "None currently").';
      }
      if (!formData.publishesContentRegularly.trim()) {
        return 'Please indicate whether you regularly publish content.';
      }
      if (!formData.previouslyHiredAgency.trim()) {
        return 'Please indicate whether you have previously hired a digital marketing agency.';
      }
      if (!formData.runningPaidAds.trim()) {
        return 'Please indicate whether you are currently running paid advertisements.';
      }
    }
    if (targetStep === 4) {
      if (!formData.primaryObjective.trim()) return 'Please select your Primary Marketing Objective.';
      if (!formData.expectedResults.trim()) return 'Please enter your Expected Results.';
      if (!formData.targetCompletionDate.trim()) return 'Please select your Target Completion Date.';
    }
    if (targetStep === 5) {
      if (!formData.targetAgeGroup.trim()) return 'Please enter your Target Age Group.';
      if (!formData.targetLocation.trim()) return 'Please enter your Target Location.';
      if (!formData.targetCountry.trim()) return 'Please enter your Target Country.';
      if (!formData.idealCustomerDesc.trim()) return 'Please answer: Who is your ideal customer?';
      if (!formData.problemSolved.trim()) return 'Please answer: What problem does your product solve?';
      if (!formData.whyChooseUs.trim()) return 'Please answer: Why should customers choose your business?';
      if (!formData.purchaseMotivation.trim()) return 'Please answer: What motivates customers to purchase your product?';
    }
    if (targetStep === 6) {
      if (!formData.brandName.trim()) return 'Please enter your Brand Name.';
      if (!formData.brandIdentityType.trim()) return 'Please select what kind of brand identity you want.';
    }
    if (targetStep === 7) {
      if (!formData.budgetCategory.trim()) return 'Please select a Budget Category.';
      if (!formData.monthlyBudget.trim()) return 'Please enter your Monthly Marketing Budget.';
      if (!formData.campaignDuration.trim()) return 'Please specify your Campaign Duration.';
    }
    if (targetStep === 8) {
      if (!formData.competitor1Name.trim()) return 'Please provide at least one Competitor Name (or write N/A if none).';
      if (!formData.businessDifferentiator.trim()) return 'Please explain what makes your business better than competitors.';
    }
    if (targetStep === 9) {
      if (!formData.postingFrequency.trim()) return 'Please select or enter your Preferred Posting Frequency.';
      if (!formData.preferredCommChannel.trim()) return 'Please select your Preferred Communication Channel.';
    }
    if (targetStep === 10) {
      if (!formData.authorizedSignatoryName.trim()) {
        return 'Please enter the Authorized Signatory Full Name.';
      }
      const requiredKeys = [
        'permManageAccounts',
        'permPublishContent',
        'permUseAssets',
        'permBudgetApproval',
        'agreeServiceCharges',
        'agreePaymentTerms',
        'agreeOwnershipTerms',
        'agreePrivacyConsent',
        'agreeRefundPolicy',
        'agreeLegalClaims',
      ];
      const missing = requiredKeys.some((k) => !(formData as any)[k]);
      if (missing) {
        return 'Please accept all permissions, billing, and DPDP Act compliance checkboxes before submitting.';
      }
    }
    return null;
  };

  const handleNextStep = () => {
    const err = validateStep(step);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setStep((s) => Math.min(10, s + 1));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    for (let s = 1; s <= 10; s++) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setFormError(err);
        return;
      }
    }

    setSubmitting(true);
    setFormError(null);
    setResendDmStatus(null);

    try {
      const cleanName = formData.clientName.trim();
      const cleanEmail = formData.email.trim().toLowerCase();
      const cleanPhone = (formData.phone || formData.whatsappNumber || formData.whatsappContact || '').trim();
      const cleanCompany = (formData.company || formData.brandName || 'S-CODERS Client').trim();
      const requirementsSummary = `Digital Marketing Strategy: ${formData.primaryObjective} | Offerings: ${formData.coreOfferings} | Budget: ₹${formData.monthlyBudget}/mo`;

      const sanitizeDocsForPayload = (docs: UploadedDmDocument[]) =>
        docs.map(({ objectUrl: _omit, ...rest }) => rest);

      const sanitizedFormPayload = {
        ...formData,
        businessProfileDocs: sanitizeDocsForPayload(formData.businessProfileDocs),
        digitalPresenceDocs: sanitizeDocsForPayload(formData.digitalPresenceDocs),
        logoFiles: sanitizeDocsForPayload(formData.logoFiles),
        brandGuidelinesFiles: sanitizeDocsForPayload(formData.brandGuidelinesFiles),
        productImagesFiles: sanitizeDocsForPayload(formData.productImagesFiles),
        companyPhotosFiles: sanitizeDocsForPayload(formData.companyPhotosFiles),
        teamPhotosFiles: sanitizeDocsForPayload(formData.teamPhotosFiles),
        promoVideosFiles: sanitizeDocsForPayload(formData.promoVideosFiles),
        previousAdDesignsFiles: sanitizeDocsForPayload(formData.previousAdDesignsFiles),
        competitorDocsFiles: sanitizeDocsForPayload(formData.competitorDocsFiles),
        contentCalendarDocsFiles: sanitizeDocsForPayload(formData.contentCalendarDocsFiles),
        legalAuthDocsFiles: sanitizeDocsForPayload(formData.legalAuthDocsFiles),
      };

      const regRes = await fetch('/api/registrations/register-and-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'service',
          itemId: 'digital-marketing',
          itemTitle: 'S-CODERS Digital Marketing & AI Growth Strategy',
          clientName: cleanName,
          clientEmail: cleanEmail,
          clientPhone: cleanPhone,
          clientOrg: cleanCompany,
          clientRole: formData.designation.trim() || 'Marketing Partner',
          idempotencyKey: `dm-reg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          metadata: {
            requirements: requirementsSummary,
            notes: requirementsSummary,
            budget: `₹${formData.monthlyBudget}/mo`,
            timeline: formData.campaignDuration,
            digitalMarketingForm: sanitizedFormPayload,
          },
          actionUrl: buildPublicShareUrl('/?view=digital-marketing'),
        }),
      });

      const regData = await regRes.json().catch(() => ({}));
      if (!regRes.ok || !regData?.success || !regData?.uid) {
        setFormError(
          regData?.error || 'Could not submit your digital marketing registration. Please check your email address and try again.'
        );
        return;
      }

      const uniqueCode = String(regData.uid).trim().toUpperCase();
      DatabaseEngine.hydrateVerifiedRecord(regData.record, regData.hydrated);

      // Sync scoders_registered_services map
      try {
        const savedMapRaw = localStorage.getItem('scoders_registered_services');
        const savedMap = savedMapRaw ? JSON.parse(savedMapRaw) : {};
        savedMap['digital-marketing'] = {
          key: uniqueCode,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          role: formData.designation.trim() || cleanCompany,
          requirements: requirementsSummary,
          notes: requirementsSummary,
          budget: `₹${formData.monthlyBudget}/mo`,
          timeline: formData.campaignDuration,
          chatId: regData.record?.chatId || regData.hydrated?.serviceRegistration?.chatId || `chat-svc-${uniqueCode}`,
          timestamp: new Date().toLocaleString(),
        };
        localStorage.setItem('scoders_registered_services', JSON.stringify(savedMap));
      } catch {}

      // Sync client display profile cleanly if not signed in
      try {
        const existingUserRaw = localStorage.getItem('scoders_user');
        const existingUser = existingUserRaw ? JSON.parse(existingUserRaw) : null;
        if (!existingUser || existingUser.email?.toLowerCase() !== cleanEmail) {
          const syncedUser: AppUser = {
            uid: regData.clientAccount?.uid || `client-${Date.now()}`,
            name: regData.clientAccount?.name || cleanName,
            email: cleanEmail,
            role: 'client',
            company: regData.clientAccount?.company || cleanCompany,
            phone: cleanPhone || regData.clientAccount?.phone || 'Not Specified',
            createdAt: regData.clientAccount?.createdAt || new Date().toISOString(),
          };
          localStorage.setItem('scoders_user', JSON.stringify(syncedUser));
        }
      } catch {}

      window.dispatchEvent(new Event('scoders_auth_change'));
      window.dispatchEvent(new Event('scoders_sessions_change'));

      setSuccessResult({
        uniqueCode,
        clientName: cleanName,
        email: cleanEmail,
        validUntil: regData.validUntil || regData.record?.validUntil,
        deduplicated: Boolean(regData.deduplicated),
        emailSent: Boolean(regData.emailSent),
        realEmailDelivered: Boolean(regData.realEmailDelivered),
        deliveryMode: regData.deliveryMode,
        previewUrl: regData.previewUrl,
        emailError: regData.emailError,
      });
    } catch (err: any) {
      console.error('Digital marketing submission error:', err);
      setFormError(err?.message || 'Unable to connect to registration server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const digitalMarketingServicesList = [
    {
      title: '1. Social Media Marketing',
      icon: Users,
      short: 'Instagram, Facebook, LinkedIn & YouTube account management, content calendars, daily reels/stories, hashtag research, and community engagement.',
      offering: 'Full-stack organic social media presence management across Instagram, Facebook, LinkedIn, and YouTube channels.',
      howItWorks: 'Our team and AI content studio build a 30-day content calendar, schedule daily posts, manage community comments, and track organic reach.',
      benefit: 'Builds lasting brand authority, engages target audiences organically, and drives qualified inbound traffic.'
    },
    {
      title: '2. Paid Advertising and Campaign Management',
      icon: TrendingUp,
      short: 'YouTube advertisements, display advertising, lead generation campaigns, retargeting campaigns, campaign optimization.',
      offering: 'High-ROI paid ad campaigns across Meta (Instagram/FB), Google Ads, and YouTube video placements.',
      howItWorks: 'We design custom creative ad banners, target exact buyer personas, set up conversion pixels, and optimize daily bidding to maximize ROAS.',
      benefit: 'Generates instant, scalable business leads and direct customer sales with measurable return on ad spend.'
    },
    {
      title: '3. Search Engine Optimization (SEO)',
      icon: Search,
      short: 'Website SEO audit, keyword research, on-page SEO, off-page SEO, technical SEO, local SEO, Google Business Profile optimization.',
      offering: 'Comprehensive technical and content SEO to rank your business at the top of Google search results.',
      howItWorks: 'We analyze your website architecture, optimize page speed, target high-intent keywords, build authoritative backlinks, and optimize local listings.',
      benefit: 'Drives consistent, high-intent organic search traffic without ongoing per-click advertising costs.'
    },
    {
      title: '4. Video Marketing',
      icon: Video,
      short: 'Instagram Reels, YouTube Shorts, product promotional videos, company introduction videos, corporate videos, video advertisements.',
      offering: 'Engaging short and long-form video production, editing, motion graphics, and product demonstrations.',
      howItWorks: 'We script, edit, and produce high-retention video content tailored for Instagram Reels, YouTube Shorts, and corporate showcases.',
      benefit: 'Captures maximum audience attention and explains complex product value propositions within seconds.'
    },
    {
      title: '5. Email and WhatsApp Marketing',
      icon: Mail,
      short: 'Promotional email campaigns, newsletter creation, welcome series, customer follow-ups, abandoned enquiry follow-ups, WhatsApp Business integration.',
      offering: 'Automated email newsletters and WhatsApp Business API pipelines to nurture leads and drive repeat purchases.',
      howItWorks: 'We set up automated welcome sequences, abandoned enquiry reminders, festival promotional broadcasts, and direct WhatsApp chat funnels.',
      benefit: 'Maximizes customer lifetime value (LTV) and recovers unclosed leads with personalized messaging.'
    },
    {
      title: '6. Influencer and Affiliate Marketing',
      icon: Award,
      short: 'Influencer identification, creator collaborations, sponsored promotions, brand ambassador campaigns, affiliate campaign management.',
      offering: 'Strategic creator partnerships and brand ambassador programs to tap into established niche audiences.',
      howItWorks: 'We identify vetted industry creators, manage sponsor contracts, coordinate product gifting, and track affiliate conversion links.',
      benefit: 'Instantly builds high consumer trust and leverages the trusted authority of industry leaders.'
    },
    {
      title: '7. Website and Conversion Marketing',
      icon: Laptop,
      short: 'Landing page creation, website optimization, lead capture forms, conversion optimization, website analytics, sales funnel development.',
      offering: 'High-converting landing pages and CRO (Conversion Rate Optimization) to turn visitors into paying customers.',
      howItWorks: 'We build lightning-fast landing pages, optimize lead capture forms, integrate web analytics, and run A/B testing on call-to-actions.',
      benefit: 'Dramatically improves your website conversion rate so every rupee of ad spend yields maximum results.'
    },
    {
      title: '8. Marketing Analytics and Business Growth',
      icon: BarChart3,
      short: 'Customer behaviour analysis, campaign performance analysis, sales funnel analysis, lead tracking, ROAS, CPL, CAC, monthly growth reports.',
      offering: 'Advanced attribution tracking and executive growth dashboards providing complete visibility into revenue ROI.',
      howItWorks: 'We aggregate multi-channel data into your client dashboard, tracking CPL, CAC, ROAS, and full campaign-to-revenue attribution.',
      benefit: 'Provides crystal-clear financial clarity on marketing profitability and guides strategic scaling decisions.'
    }
  ];

  return (
    <div className="min-h-screen bg-brand-dark pt-12 pb-24 text-gray-100 relative overflow-hidden">
      {/* Dynamic Glow Backgrounds */}
      <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-brand-teal/5 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/3 left-10 w-[500px] h-[500px] bg-blue-600/5 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header Breadcrumb & Title */}
        <div className="text-center max-w-4xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-teal/10 border border-brand-teal/30 text-brand-teal text-xs font-mono uppercase tracking-widest mb-4">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>S-CODERS Digital Marketing Growth Ecosystem</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-display font-extrabold text-white mb-6">
            Autonomous AI Growth, Multi-Channel Ads & Performance Marketing
          </h1>
          <p className="text-gray-300 font-sans text-base sm:text-lg leading-relaxed">
            Explore our professional digital marketing services through interactive flipping cards, leverage live Gemini AI tools, and submit your client registration.
          </p>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap justify-center gap-2 mt-8">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-2.5 rounded-xl font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-brand-teal text-brand-dark font-bold shadow-lg shadow-brand-teal/20'
                  : 'bg-brand-card/60 text-gray-400 hover:text-white border border-white/10'
              }`}
            >
              Overview & Uniqueness
            </button>
            <button
              onClick={() => setActiveTab('services')}
              className={`px-4 py-2.5 rounded-xl font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'services'
                  ? 'bg-brand-teal text-brand-dark font-bold shadow-lg shadow-brand-teal/20'
                  : 'bg-brand-card/60 text-gray-400 hover:text-white border border-white/10'
              }`}
            >
              Services Provided
            </button>
            <button
              onClick={() => setActiveTab('ai-tools')}
              className={`px-4 py-2.5 rounded-xl font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'ai-tools'
                  ? 'bg-brand-teal text-brand-dark font-bold shadow-lg shadow-brand-teal/20'
                  : 'bg-brand-card/60 text-gray-400 hover:text-white border border-white/10'
              }`}
            >
              Live AI Marketing Suite
            </button>
            <button
              onClick={() => setActiveTab('ecosystem-dashboard')}
              className={`px-4 py-2.5 rounded-xl font-mono text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'ecosystem-dashboard'
                  ? 'bg-brand-teal text-brand-dark font-bold shadow-lg shadow-brand-teal/20'
                  : 'bg-brand-card/60 text-gray-400 hover:text-white border border-white/10'
              }`}
            >
              <Shield className="w-4 h-4 text-brand-teal" />
              <span>Growth Ecosystem & Security</span>
            </button>
            <button
              onClick={() => setActiveTab('apply')}
              className={`px-4 py-2.5 rounded-xl font-mono text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'apply'
                  ? 'bg-brand-teal text-brand-dark font-bold shadow-lg shadow-brand-teal/20'
                  : 'bg-gradient-to-r from-brand-teal/20 to-blue-500/20 text-brand-teal border border-brand-teal/40 hover:bg-brand-teal/30'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Digital Marketing Application</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Overview & Uniqueness */}
        {activeTab === 'overview' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-12"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              <div className="bg-brand-card/50 border border-white/10 rounded-2xl p-6 hover:border-brand-teal/40 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal mb-4 group-hover:scale-110 transition-transform">
                  <Bot className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-display font-bold text-white mb-2">1. AI Marketing Growth Advisor</h3>
                <p className="text-gray-400 text-xs font-sans leading-relaxed">
                  Fully implemented AI consultant that analyzes business goals and executes live Gemini AI calls to recommend platform splits, budgets, and lead funnels.
                </p>
              </div>

              <div className="bg-brand-card/50 border border-white/10 rounded-2xl p-6 hover:border-brand-teal/40 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4 group-hover:scale-110 transition-transform">
                  <Search className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-display font-bold text-white mb-2">2. Competitor Intelligence AI</h3>
                <p className="text-gray-400 text-xs font-sans leading-relaxed">
                  Automated competitor audits powered by Gemini AI scanning content gaps, SEO opportunities, and ad weaknesses to outrank competition.
                </p>
              </div>

              <div className="bg-brand-card/50 border border-white/10 rounded-2xl p-6 hover:border-brand-teal/40 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-4 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-display font-bold text-white mb-2">3. AI Automatic Content Studio</h3>
                <p className="text-gray-400 text-xs font-sans leading-relaxed">
                  Generate Instagram captions, promotional reels scripts, YouTube descriptions, and festival ad copy adhering strictly to brand color guidelines.
                </p>
              </div>

              <div className="bg-brand-card/50 border border-white/10 rounded-2xl p-6 hover:border-brand-teal/40 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4 group-hover:scale-110 transition-transform">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-display font-bold text-white mb-2">4. AI Campaign Simulator</h3>
                <p className="text-gray-400 text-xs font-sans leading-relaxed">
                  Simulate ad campaigns before spending real money. Input budget and objectives to forecast reach, impressions, CPC, and potential leads.
                </p>
              </div>

              <div className="bg-brand-card/50 border border-white/10 rounded-2xl p-6 hover:border-brand-teal/40 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4 group-hover:scale-110 transition-transform">
                  <Globe className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-display font-bold text-white mb-2">5. Multi-Language Marketing Generator</h3>
                <p className="text-gray-400 text-xs font-sans leading-relaxed">
                  Instantly translate and culturally localize marketing copy into Kannada, Hindi, Telugu, Tamil, Marathi, and Gujarati with festival phrasing.
                </p>
              </div>

              <div className="bg-brand-card/50 border border-white/10 rounded-2xl p-6 hover:border-brand-teal/40 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-4 group-hover:scale-110 transition-transform">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-display font-bold text-white mb-2">6. Campaign-to-Revenue Attribution</h3>
                <p className="text-gray-400 text-xs font-sans leading-relaxed">
                  Track the full journey: Ad Click → Website Visit → Enquiry → WhatsApp Chat → Qualified Lead → Purchase with verified sales attribution.
                </p>
              </div>

            </div>
          </motion.div>
        )}

        {/* Tab 2: Services Provided with Interactive 3D Flipping Cards */}
        {activeTab === 'services' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-12"
          >
            {/* Required Heading */}
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <h2 className="text-2xl sm:text-4xl font-display font-extrabold text-white">
                Digital Marketing Services – S-CODERS Will Provide
              </h2>
              <p className="text-gray-400 text-xs sm:text-sm font-sans">
                Click or hover on any service card below to flip it and explore detailed offerings, execution workflows, and business benefits.
              </p>
            </div>

            {/* Flipping Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {digitalMarketingServicesList.map((srv, idx) => {
                const IconComp = srv.icon;
                const isFlipped = !!flippedCards[idx];

                return (
                  <div
                    key={idx}
                    className="h-[380px] cursor-pointer perspective-1000 group"
                    onClick={() => toggleCardFlip(idx)}
                  >
                    <div className={`relative w-full h-full duration-500 transform-style-3d transition-transform ${isFlipped ? 'rotate-y-180' : 'group-hover:rotate-y-180'}`}>
                      
                      {/* FRONT OF CARD */}
                      <div className="absolute inset-0 w-full h-full bg-brand-card/90 border border-white/10 rounded-3xl p-6 flex flex-col justify-between backface-hidden shadow-xl hover:border-brand-teal/50 transition-colors">
                        <div>
                          <div className="w-12 h-12 rounded-2xl bg-brand-teal/10 border border-brand-teal/20 flex items-center justify-center text-brand-teal mb-4">
                            <IconComp className="w-6 h-6" />
                          </div>
                          <h3 className="text-lg font-display font-bold text-white mb-3">{srv.title}</h3>
                          <p className="text-gray-400 text-xs font-sans leading-relaxed line-clamp-4">{srv.short}</p>
                        </div>
                        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-brand-teal">
                          <span>Tap card to flip & read</span>
                          <RotateCcw className="w-3.5 h-3.5 animate-pulse" />
                        </div>
                      </div>

                      {/* BACK OF CARD */}
                      <div className="absolute inset-0 w-full h-full bg-[#0E2A3E] border border-brand-teal/40 rounded-3xl p-6 flex flex-col justify-between backface-hidden rotate-y-180 shadow-2xl overflow-y-auto custom-scrollbar">
                        <div className="space-y-3">
                          <h4 className="text-xs font-mono font-bold text-brand-teal uppercase tracking-wider">{srv.title}</h4>
                          <div>
                            <p className="text-[10px] font-mono text-gray-400 uppercase tracking-widest font-bold">What We Offer</p>
                            <p className="text-xs text-white font-sans mt-0.5 leading-normal">{srv.offering}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-mono text-gray-400 uppercase tracking-widest font-bold">How It Works</p>
                            <p className="text-xs text-gray-300 font-sans mt-0.5 leading-normal">{srv.howItWorks}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-mono text-brand-teal uppercase tracking-widest font-bold">Business Benefit</p>
                            <p className="text-xs text-brand-teal/90 font-sans mt-0.5 leading-normal">{srv.benefit}</p>
                          </div>
                        </div>
                        <div className="pt-3 border-t border-white/10 text-right text-[10px] font-mono text-gray-400">
                          Click to flip back ⟲
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>

            {/* Prominent Digital Marketing Registration Button at bottom of services */}
            <div className="pt-12 text-center">
              <div className="bg-gradient-to-r from-brand-teal/20 via-blue-600/20 to-brand-card border border-brand-teal/40 rounded-3xl p-8 sm:p-12 text-center relative overflow-hidden shadow-2xl">
                <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none" />
                <h3 className="text-2xl sm:text-3xl font-display font-bold text-white mb-3 relative z-10">
                  Ready to launch your digital marketing campaigns with S-CODERS?
                </h3>
                <p className="text-gray-300 text-xs sm:text-sm max-w-xl mx-auto mb-8 relative z-10 font-sans">
                  Proceed to our multi-step client onboarding form to submit your requirements, secure your unique registration code, and trigger automated confirmation emails.
                </p>
                <button
                  onClick={() => { setActiveTab('apply'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="px-8 py-4 bg-brand-teal hover:bg-white text-brand-dark rounded-2xl font-mono text-xs uppercase tracking-widest font-black transition-all cursor-pointer shadow-xl relative z-10 inline-flex items-center gap-2 group"
                >
                  <span>Digital Marketing Registration</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Tab 3: Live AI Marketing Suite */}
        {activeTab === 'ai-tools' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-brand-card/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-md"
          >
            <div className="flex flex-wrap gap-2 mb-8 border-b border-white/10 pb-4">
              {[
                { id: 'advisor', label: '1. AI Growth Advisor' },
                { id: 'competitor', label: '2. Competitor Intelligence AI' },
                { id: 'studio', label: '3. Automatic Content Studio' },
                { id: 'simulator', label: '4. Campaign Simulator' },
                { id: 'multilang', label: '5. Multi-Language Generator' }
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => { setActiveAiTool(t.id as any); setAiError(null); }}
                  className={`px-4 py-2 rounded-xl font-mono text-xs uppercase tracking-wider transition-all cursor-pointer ${
                    activeAiTool === t.id
                      ? 'bg-brand-teal text-brand-dark font-bold'
                      : 'bg-white/5 text-gray-300 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {aiError && (
              <div className="mb-4 p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-xs font-mono text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{aiError}</span>
              </div>
            )}

            <div className="space-y-6">
              {activeAiTool === 'advisor' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-display font-bold text-white">AI Marketing Growth Advisor</h3>
                  <p className="text-gray-400 text-xs leading-relaxed">
                    Our AI advisor runs live Gemini AI analysis to examine your business goals, recommend platform splits, and forecast leads.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={advisorInput.businessType}
                      onChange={(e) => setAdvisorInput({ ...advisorInput, businessType: e.target.value })}
                      placeholder="Business Type"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={advisorInput.monthlyBudget}
                      onChange={(e) => setAdvisorInput({ ...advisorInput, monthlyBudget: e.target.value })}
                      placeholder="Monthly Budget (₹)"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono"
                    />
                    <button
                      onClick={() => executeAiToolRequest('ai-advisor', advisorInput)}
                      disabled={aiLoading}
                      className="px-4 py-2 bg-brand-teal text-brand-dark font-bold rounded-xl text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-white"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{aiLoading ? 'Analyzing with Gemini...' : 'Run Live AI Growth Advisor'}</span>
                    </button>
                  </div>

                  {aiAdvisorResult && (
                    <div className="p-5 bg-brand-dark/90 border border-brand-teal/40 rounded-2xl font-mono text-xs text-brand-teal space-y-2 whitespace-pre-line leading-relaxed">
                      <p className="font-bold text-white text-sm border-b border-brand-teal/20 pb-2">🤖 Gemini AI Growth Strategy Report:</p>
                      {aiAdvisorResult}
                    </div>
                  )}
                </div>
              )}

              {activeAiTool === 'competitor' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-display font-bold text-white">Competitor Intelligence AI Scanner</h3>
                  <p className="text-gray-400 text-xs leading-relaxed">
                    Scan competitor websites and social media channels to reveal keyword gaps and differentiation strategies.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={competitorInput.competitorName}
                      onChange={(e) => setCompetitorInput({ ...competitorInput, competitorName: e.target.value })}
                      placeholder="Competitor Name"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={competitorInput.competitorWebsite}
                      onChange={(e) => setCompetitorInput({ ...competitorInput, competitorWebsite: e.target.value })}
                      placeholder="Competitor Website URL"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <button
                      onClick={() => executeAiToolRequest('competitor-audit', competitorInput)}
                      disabled={aiLoading}
                      className="px-4 py-2 bg-brand-teal text-brand-dark font-bold rounded-xl text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-white"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{aiLoading ? 'Scanning Competitor...' : 'Run Competitor Audit'}</span>
                    </button>
                  </div>

                  {competitorResult && (
                    <div className="p-5 bg-brand-dark/90 border border-blue-500/40 rounded-2xl font-mono text-xs text-blue-300 space-y-2 whitespace-pre-line leading-relaxed">
                      <p className="font-bold text-white text-sm border-b border-blue-500/20 pb-2">🔍 Competitor Intelligence Audit:</p>
                      {competitorResult}
                    </div>
                  )}
                </div>
              )}

              {activeAiTool === 'studio' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-display font-bold text-white">AI Automatic Content Studio</h3>
                  <p className="text-gray-400 text-xs leading-relaxed">
                    Generate multi-platform Instagram captions, reels scripts, and ad copy conforming to brand guidelines.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={contentInput.brandName}
                      onChange={(e) => setContentInput({ ...contentInput, brandName: e.target.value })}
                      placeholder="Brand Name"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={contentInput.topic}
                      onChange={(e) => setContentInput({ ...contentInput, topic: e.target.value })}
                      placeholder="Content Topic / Offer"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <button
                      onClick={() => executeAiToolRequest('content-studio', contentInput)}
                      disabled={aiLoading}
                      className="px-4 py-2 bg-brand-teal text-brand-dark font-bold rounded-xl text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-white"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{aiLoading ? 'Generating Content...' : 'Generate Content Post'}</span>
                    </button>
                  </div>

                  {contentStudioResult && (
                    <div className="p-5 bg-brand-dark/90 border border-purple-500/40 rounded-2xl font-mono text-xs text-purple-300 space-y-2 whitespace-pre-line leading-relaxed">
                      <p className="font-bold text-white text-sm border-b border-purple-500/20 pb-2">✨ Generated Content Studio Output:</p>
                      {contentStudioResult}
                    </div>
                  )}
                </div>
              )}

              {activeAiTool === 'simulator' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-display font-bold text-white">AI Campaign Simulator</h3>
                  <p className="text-gray-400 text-xs leading-relaxed">
                    Forecast campaign performance metrics (Reach, CPC, CPL, ROAS) before spending advertising money.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={simulatorInput.budget}
                      onChange={(e) => setSimulatorInput({ ...simulatorInput, budget: e.target.value })}
                      placeholder="Ad Budget (₹)"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono"
                    />
                    <input
                      type="text"
                      value={simulatorInput.objective}
                      onChange={(e) => setSimulatorInput({ ...simulatorInput, objective: e.target.value })}
                      placeholder="Campaign Objective"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <button
                      onClick={() => executeAiToolRequest('campaign-simulator', simulatorInput)}
                      disabled={aiLoading}
                      className="px-4 py-2 bg-brand-teal text-brand-dark font-bold rounded-xl text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-white"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{aiLoading ? 'Simulating Campaign...' : 'Run Campaign Simulation'}</span>
                    </button>
                  </div>

                  {simulatorResult && (
                    <div className="p-5 bg-brand-dark/90 border border-emerald-500/40 rounded-2xl font-mono text-xs text-emerald-300 space-y-2 whitespace-pre-line leading-relaxed">
                      <p className="font-bold text-white text-sm border-b border-emerald-500/20 pb-2">📊 Campaign Simulation Forecast:</p>
                      {simulatorResult}
                    </div>
                  )}
                </div>
              )}

              {activeAiTool === 'multilang' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-display font-bold text-white">Multi-Language Marketing Generator</h3>
                  <p className="text-gray-400 text-xs leading-relaxed">
                    Translate and culturally localize marketing campaigns into regional Indian languages (Kannada, Hindi, Telugu, Tamil, Marathi, etc.).
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={multilangInput.targetLanguage}
                      onChange={(e) => setMultilangInput({ ...multilangInput, targetLanguage: e.target.value })}
                      placeholder="Target Language (e.g. Kannada)"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={multilangInput.text}
                      onChange={(e) => setMultilangInput({ ...multilangInput, text: e.target.value })}
                      placeholder="English Copy to Localize"
                      className="bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <button
                      onClick={() => executeAiToolRequest('multilang-generator', multilangInput)}
                      disabled={aiLoading}
                      className="px-4 py-2 bg-brand-teal text-brand-dark font-bold rounded-xl text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-white"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{aiLoading ? 'Translating...' : 'Generate Regional Copy'}</span>
                    </button>
                  </div>

                  {multilangResult && (
                    <div className="p-5 bg-brand-dark/90 border border-amber-500/40 rounded-2xl font-mono text-xs text-amber-300 space-y-2 whitespace-pre-line leading-relaxed">
                      <p className="font-bold text-white text-sm border-b border-amber-500/20 pb-2">🌐 Localized Regional Copy:</p>
                      {multilangResult}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Tab 4: Growth Ecosystem Dashboard & Security */}
        {activeTab === 'ecosystem-dashboard' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* Performance Tracking Metrics Suite */}
            <div className="bg-brand-card/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-md space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <span className="text-xs font-mono text-brand-teal uppercase tracking-widest font-bold">Analytics & Attribution</span>
                  <h3 className="text-2xl font-display font-bold text-white">Precision Performance Metrics Suite</h3>
                </div>
                <div className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
                  Live API Sync Active
                </div>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Reach', value: '48,250', desc: 'Unique accounts' },
                  { label: 'Impressions', value: '112,400', desc: 'Total ad views' },
                  { label: 'Followers', value: '4,850', desc: 'Growth (+18%)' },
                  { label: 'Engagement Rate', value: '6.4%', desc: 'Likes, comments, shares' },
                  { label: 'Website Visitors', value: '12,350', desc: 'Unique sessions' },
                  { label: 'Click-Through Rate (CTR)', value: '3.8%', desc: 'Ad click ratio' },
                  { label: 'Cost Per Click (CPC)', value: '₹14.50', desc: 'Average cost' },
                  { label: 'Cost Per Lead (CPL)', value: '₹320', desc: 'Qualified lead cost' },
                  { label: 'Conversion Rate', value: '4.2%', desc: 'Visitor to enquiry' },
                  { label: 'Customer Acq. Cost (CAC)', value: '₹2,450', desc: 'Per closed customer' },
                  { label: 'Return on Ad Spend (ROAS)', value: '4.2x', desc: 'Revenue multiplier' },
                  { label: 'Verified Revenue', value: '₹3,15,000', desc: 'Attributed sales' }
                ].map((m, idx) => (
                  <div key={idx} className="bg-brand-dark/80 border border-white/10 rounded-2xl p-4 space-y-1">
                    <p className="text-[10px] font-mono text-gray-400 uppercase tracking-wider">{m.label}</p>
                    <div className="text-xl font-mono font-black text-white">{m.value}</div>
                    <p className="text-[9px] font-sans text-gray-500">{m.desc}</p>
                  </div>
                ))}
              </div>

              {/* Non-Guarantee Disclaimer as Required */}
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-200 font-sans leading-relaxed">
                  <strong className="font-bold">Performance Disclaimer:</strong> Performance metrics reflect historical benchmarks and campaign simulations. S-CODERS operates transparently and does not guarantee fixed numbers of followers, leads, or sales.
                </p>
              </div>
            </div>

            {/* Security, Privacy & RBAC Control Panel */}
            <div className="bg-brand-card/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-md space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <span className="text-xs font-mono text-brand-teal uppercase tracking-widest font-bold">Enterprise Governance</span>
                  <h3 className="text-2xl font-display font-bold text-white">Security, RBAC & Consent Management</h3>
                </div>
                <div className="px-3 py-1 rounded-full bg-brand-teal/10 border border-brand-teal/30 text-brand-teal text-xs font-mono">
                  DPDP Act Compliant
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="text-sm font-mono text-gray-300 uppercase tracking-wider font-bold">Role-Based Access Control (RBAC)</h4>
                  <div className="space-y-2">
                    {[
                      { role: 'Administrator', access: 'Full database control, billing invoices, campaign approvals, and security audit logs.' },
                      { role: 'Marketing Employee', access: 'Content studio access, ad campaign creation, and analytics reporting.' },
                      { role: 'Client Partner', access: 'Dedicated dashboard, live performance metrics, campaign-to-revenue attribution, and approval panel.' }
                    ].map((rb, i) => (
                      <div key={i} className="p-3 bg-brand-dark/80 border border-white/10 rounded-xl space-y-1">
                        <span className="text-xs font-bold text-brand-teal font-mono">{rb.role}</span>
                        <p className="text-xs text-gray-400 font-sans">{rb.access}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-mono text-gray-300 uppercase tracking-wider font-bold">Consent & Data Governance</h4>
                  <div className="p-4 bg-brand-dark/80 border border-white/10 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-white">Social Media API Data Consent</p>
                        <p className="text-[10px] text-gray-400">Official platform API permissions enabled via OAuth.</p>
                      </div>
                      <button
                        onClick={() => setConsentGranted(!consentGranted)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors ${
                          consentGranted ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-red-500/20 text-red-300 border border-red-500/40'
                        }`}
                      >
                        {consentGranted ? 'Connected & Active' : 'Disconnected'}
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-1">Data Retention Period (Days)</label>
                      <select
                        value={dataRetentionDays}
                        onChange={(e) => setDataRetentionDays(e.target.value)}
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-brand-teal"
                      >
                        <option value="90">90 Days</option>
                        <option value="180">180 Days</option>
                        <option value="365">365 Days (1 Year)</option>
                        <option value="730">730 Days (2 Years)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10">
                <h4 className="text-sm font-mono text-gray-300 uppercase tracking-wider font-bold mb-3">Activity Logs & Audit History</h4>
                <div className="space-y-2">
                  {auditLogs.map(log => (
                    <div key={log.id} className="p-3 bg-brand-dark/60 border border-white/5 rounded-xl flex items-center justify-between text-xs font-mono">
                      <span className="text-gray-300">{log.action}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-gray-500">{log.timestamp}</span>
                        <span className="px-2 py-0.5 rounded bg-brand-teal/10 text-brand-teal text-[10px]">{log.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Tab 5: 10-Step Multi-Step Client Registration Form */}
        {activeTab === 'apply' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-4xl mx-auto"
          >
            {successResult ? (
              <div className="bg-brand-card/80 border border-brand-teal/40 rounded-3xl p-8 sm:p-12 text-center backdrop-blur-md shadow-2xl space-y-6">
                <div className="w-16 h-16 bg-brand-teal/20 border border-brand-teal/40 rounded-2xl flex items-center justify-center text-brand-teal mx-auto animate-bounce">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h2 className="text-3xl font-display font-bold text-white">Application Successfully Submitted!</h2>
                <p className="text-gray-300 text-sm max-w-lg mx-auto">
                  Thank you, <span className="text-brand-teal font-bold">{successResult.clientName}</span>. Your digital marketing strategy application has been permanently registered in the S-CODERS database for <span className="text-brand-teal font-bold">{successResult.email}</span>.
                </p>

                {/* Honest Email Delivery Status & Resend Panel */}
                <div
                  className={`p-4 rounded-2xl max-w-xl mx-auto text-left flex items-start gap-3 border ${
                    successResult.realEmailDelivered
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : successResult.deliveryMode === 'failed'
                      ? 'bg-red-500/10 border-red-500/30'
                      : 'bg-blue-500/10 border-blue-500/30'
                  }`}
                >
                  <Mail
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      successResult.realEmailDelivered
                        ? 'text-emerald-400'
                        : successResult.deliveryMode === 'failed'
                        ? 'text-red-400'
                        : 'text-blue-400'
                    }`}
                  />
                  <div className="text-xs space-y-1.5 flex-1">
                    <p
                      className={`font-semibold ${
                        successResult.realEmailDelivered
                          ? 'text-emerald-200'
                          : successResult.deliveryMode === 'failed'
                          ? 'text-red-200'
                          : 'text-blue-200'
                      }`}
                    >
                      {successResult.realEmailDelivered
                        ? `✓ Delivered Directly to ${successResult.email} via scoders82@gmail.com`
                        : successResult.deliveryMode === 'queued'
                        ? `Dispatching Confirmation Email to ${successResult.email}...`
                        : successResult.deliveryMode === 'ethereal' || successResult.deliveryMode === 'simulated'
                        ? 'Email Prepared in SMTP Sandbox Mode (scoders82@gmail.com)'
                        : successResult.deliveryMode === 'failed'
                        ? 'Email Delivery Pending — Registration Saved Safely'
                        : successResult.deduplicated && successResult.emailSent === false
                        ? 'Existing Active Registration Matched — Click Resend Below to Email Inbox'
                        : 'Confirmation Emailed from scoders82@gmail.com'}
                    </p>
                    {successResult.emailError && (
                      <p className="text-[11px] text-red-300">{successResult.emailError}</p>
                    )}
                    {successResult.deliveryMode === 'ethereal' && successResult.previewUrl && (
                      <a
                        href={successResult.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-brand-teal hover:text-white underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Open Test Email Preview</span>
                      </a>
                    )}
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={resendingDmEmail}
                        onClick={async () => {
                          if (!successResult.uniqueCode || resendingDmEmail) return;
                          setResendingDmEmail(true);
                          setResendDmStatus(null);
                          try {
                            const r = await fetch('/api/registrations/resend-email', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                uid: successResult.uniqueCode,
                                email: successResult.email,
                              }),
                            });
                            const d = await r.json().catch(() => ({}));
                            if (!r.ok || !d?.success) {
                              setResendDmStatus({ ok: false, msg: d?.error || 'Could not resend confirmation email.' });
                            } else {
                              setResendDmStatus({
                                ok: true,
                                msg: d.realEmailDelivered
                                  ? `Delivered to ${d.to || successResult.email} inbox!`
                                  : 'Confirmation re-dispatched via scoders82@gmail.com.',
                              });
                              setSuccessResult((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      emailSent: Boolean(d.emailSent),
                                      realEmailDelivered: Boolean(d.realEmailDelivered),
                                      deliveryMode: d.deliveryMode,
                                      previewUrl: d.previewUrl || prev.previewUrl,
                                      emailError: d.error,
                                    }
                                  : prev
                              );
                            }
                          } catch {
                            setResendDmStatus({ ok: false, msg: 'Network error while resending confirmation email.' });
                          } finally {
                            setResendingDmEmail(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-mono font-bold text-white disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${resendingDmEmail ? 'animate-spin' : ''}`} />
                        <span>{resendingDmEmail ? 'Sending Email...' : 'Resend Confirmation Email to Inbox'}</span>
                      </button>
                      {resendDmStatus && (
                        <span className={`text-[11px] font-mono ${resendDmStatus.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                          {resendDmStatus.msg}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-brand-dark/90 border border-brand-teal/30 rounded-2xl max-w-md mx-auto space-y-3">
                  <p className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">Your Unique Digital Marketing Registration Code</p>
                  <div className="text-3xl font-mono font-black text-brand-teal tracking-wider">{successResult.uniqueCode}</div>
                  
                  {/* IMPORTANT WARNING MESSAGE AS REQUESTED */}
                  <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-left">
                    <p className="text-xs text-amber-300 font-sans leading-relaxed">
                      <strong className="font-bold">IMPORTANT:</strong> Please copy and save your unique registration code. You will need this code for future communication, reference, and tracking of your digital marketing registration with S-CODERS.
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(successResult.uniqueCode);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2500);
                    }}
                    className="mt-3 px-4 py-2.5 bg-brand-teal hover:bg-white text-brand-dark rounded-xl text-xs font-mono font-bold flex items-center justify-center gap-2 mx-auto cursor-pointer shadow-md"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCode ? 'Copied to Clipboard!' : 'Copy Unique Registration Code'}</span>
                  </button>
                </div>

                <div className="pt-4 flex justify-center gap-4">
                  <button
                    onClick={() => {
                      setSuccessResult(null);
                      setFormError(null);
                      setResendDmStatus(null);
                      setFormData(createEmptyDmFormData());
                      setStep(1);
                    }}
                    className="px-6 py-2.5 bg-brand-card border border-white/10 rounded-xl text-xs font-mono text-gray-300 hover:text-white cursor-pointer"
                  >
                    Submit Another Application
                  </button>
                  {onNavigate && (
                    <button
                      onClick={() => onNavigate('portal')}
                      className="px-6 py-2.5 bg-brand-teal text-brand-dark font-bold rounded-xl text-xs font-mono uppercase tracking-wider cursor-pointer shadow-lg"
                    >
                      Go to Client Portal
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleFormSubmit} className="bg-brand-card/60 border border-white/10 rounded-3xl p-6 sm:p-10 backdrop-blur-md shadow-2xl space-y-8">
                
                {/* Step Progress Header & Step Bar */}
                <div className="space-y-4 border-b border-white/10 pb-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-mono text-brand-teal uppercase tracking-widest font-bold">Step {step} of 10</span>
                      <h3 className="text-xl font-display font-bold text-white mt-1">
                        {step === 1 && '1. Basic Client Information'}
                        {step === 2 && '2. Business Information Q&A'}
                        {step === 3 && '3. Digital Presence & Social Media'}
                        {step === 4 && '4. Marketing Objectives'}
                        {step === 5 && '5. Target Audience Information'}
                        {step === 6 && '6. Branding, Creative Preferences & Document Uploads'}
                        {step === 7 && '7. Advertisement & Marketing Budget'}
                        {step === 8 && '8. Competitor Information'}
                        {step === 9 && '9. Content & Communication Preferences'}
                        {step === 10 && '10. Legal Permissions, Authorization & Agreements'}
                      </h3>
                    </div>
                    <div className="text-xs font-mono text-brand-teal bg-brand-teal/10 px-3 py-1 rounded-full border border-brand-teal/30">
                      {Math.round((step / 10) * 100)}% Complete
                    </div>
                  </div>
                  <div className="w-full h-2 bg-brand-dark rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-brand-teal to-blue-500 transition-all duration-300"
                      style={{ width: `${Math.round((step / 10) * 100)}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-10 gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => {
                          if (num <= step) {
                            setFormError(null);
                            setStep(num);
                          }
                        }}
                        disabled={num > step}
                        className={`py-1 rounded-lg text-[10px] font-mono transition-colors ${
                          num === step
                            ? 'bg-brand-teal text-brand-dark font-bold'
                            : num < step
                            ? 'bg-brand-teal/20 text-brand-teal hover:bg-brand-teal/30 cursor-pointer'
                            : 'bg-brand-dark/70 text-gray-600 cursor-not-allowed'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Step 1: Basic Client Information */}
                {step === 1 && (
                  <div className="space-y-4">
                    <p className="text-xs text-gray-400 font-sans">
                      Enter your personal and primary business contact details. All fields start blank so only your verified information is recorded.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={formData.clientName}
                          onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                          placeholder="Enter your full name"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Registered Gmail / Email Address *</label>
                        <input
                          type="email"
                          required
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          placeholder="Enter your email address"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Phone Number *</label>
                        <input
                          type="tel"
                          required
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          placeholder="Enter phone number with country code"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">WhatsApp Number</label>
                        <input
                          type="tel"
                          value={formData.whatsappNumber}
                          onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                          placeholder="Enter WhatsApp number (if different)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Company / Brand Name *</label>
                        <input
                          type="text"
                          required
                          value={formData.company}
                          onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                          placeholder="Enter your company or brand name"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Designation / Role *</label>
                        <input
                          type="text"
                          required
                          value={formData.designation}
                          onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                          placeholder="e.g. Founder, Marketing Head, Owner"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">City, State &amp; Country</label>
                        <input
                          type="text"
                          value={formData.clientLocation}
                          onChange={(e) => setFormData({ ...formData, clientLocation: e.target.value })}
                          placeholder="e.g. Bengaluru, Karnataka, India"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Business Website URL</label>
                        <input
                          type="url"
                          value={formData.websiteUrl}
                          onChange={(e) => setFormData({ ...formData, websiteUrl: e.target.value })}
                          placeholder="https://yourwebsite.com (optional)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 2: Business Information (Interactive Click-to-Answer Q&A + Upload) */}
                {step === 2 && (
                  <div className="space-y-4">
                    <p className="text-xs text-gray-400 font-sans">
                      Click any business question below to enter your own company and brand information.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block bg-brand-dark/50 border border-white/10 hover:border-brand-teal/40 rounded-2xl p-4 cursor-text transition-colors">
                        <span className="block text-xs font-mono text-brand-teal uppercase tracking-wider mb-2">Q1. What is your Business Type / Industry? *</span>
                        <input
                          type="text"
                          required
                          value={formData.businessType}
                          onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                          placeholder="Type your industry or business category"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </label>
                      <label className="block bg-brand-dark/50 border border-white/10 hover:border-brand-teal/40 rounded-2xl p-4 cursor-text transition-colors">
                        <span className="block text-xs font-mono text-brand-teal uppercase tracking-wider mb-2">Q2. What stage is your business currently in? *</span>
                        <select
                          required
                          value={formData.businessStage}
                          onChange={(e) => setFormData({ ...formData, businessStage: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select your business stage --</option>
                          <option value="New Launch / Pre-Launch">New Launch / Pre-Launch</option>
                          <option value="Early Stage Startup (0-2 Years)">Early Stage Startup (0-2 Years)</option>
                          <option value="Growth Stage Business">Growth Stage Business</option>
                          <option value="Established Enterprise / Brand">Established Enterprise / Brand</option>
                        </select>
                      </label>
                    </div>

                    <label className="block bg-brand-dark/50 border border-white/10 hover:border-brand-teal/40 rounded-2xl p-4 cursor-text transition-colors">
                      <span className="block text-xs font-mono text-brand-teal uppercase tracking-wider mb-2">Q3. Year Established &amp; Team Size</span>
                      <input
                        type="text"
                        value={formData.yearAndTeamSize}
                        onChange={(e) => setFormData({ ...formData, yearAndTeamSize: e.target.value })}
                        placeholder="e.g. Founded in 2023, 12 employees"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm"
                      />
                    </label>

                    <label className="block bg-brand-dark/50 border border-white/10 hover:border-brand-teal/40 rounded-2xl p-4 cursor-text transition-colors">
                      <span className="block text-xs font-mono text-brand-teal uppercase tracking-wider mb-2">Q4. What are your Core Offerings, Products or Services? *</span>
                      <textarea
                        rows={3}
                        required
                        value={formData.coreOfferings}
                        onChange={(e) => setFormData({ ...formData, coreOfferings: e.target.value })}
                        placeholder="Click and type your main products or services..."
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm resize-none"
                      />
                    </label>

                    <label className="block bg-brand-dark/50 border border-white/10 hover:border-brand-teal/40 rounded-2xl p-4 cursor-text transition-colors">
                      <span className="block text-xs font-mono text-brand-teal uppercase tracking-wider mb-2">Q5. Describe your Company or Brand in Detail *</span>
                      <textarea
                        rows={3}
                        required
                        value={formData.businessDescription}
                        onChange={(e) => setFormData({ ...formData, businessDescription: e.target.value })}
                        placeholder="Click and describe your company mission, story, and how your business operates..."
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm resize-none"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block bg-brand-dark/50 border border-white/10 hover:border-brand-teal/40 rounded-2xl p-4 cursor-text transition-colors">
                        <span className="block text-xs font-mono text-brand-teal uppercase tracking-wider mb-2">Q6. What is your Unique Selling Proposition (USP)?</span>
                        <input
                          type="text"
                          value={formData.businessUsp}
                          onChange={(e) => setFormData({ ...formData, businessUsp: e.target.value })}
                          placeholder="What makes your offering unique?"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </label>
                      <label className="block bg-brand-dark/50 border border-white/10 hover:border-brand-teal/40 rounded-2xl p-4 cursor-text transition-colors">
                        <span className="block text-xs font-mono text-brand-teal uppercase tracking-wider mb-2">Q7. Current Customers &amp; Service Areas</span>
                        <input
                          type="text"
                          value={formData.currentMarketReach}
                          onChange={(e) => setFormData({ ...formData, currentMarketReach: e.target.value })}
                          placeholder="Where do you currently sell or serve?"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </label>
                    </div>

                    <DocumentUploadField
                      label="Upload Company Profile / Business Brochure / Registration Document (Optional)"
                      hint="Accepted: PDF, DOC, DOCX, PNG, JPG"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      multiple
                      files={formData.businessProfileDocs}
                      onChange={(nextFiles) => setFormData({ ...formData, businessProfileDocs: nextFiles })}
                    />
                  </div>
                )}

                {/* Step 3: Digital Presence & Social Media Accounts */}
                {step === 3 && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-2">
                        Which social media platforms are you currently using? * (Select all that apply)
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {['Instagram', 'Facebook', 'LinkedIn', 'YouTube', 'Twitter / X', 'WhatsApp Business', 'Google Business Profile', 'Pinterest', 'None currently'].map(plat => (
                          <button
                            type="button"
                            key={plat}
                            onClick={() => handleCheckboxToggle('platformsUsed', plat)}
                            className={`p-3 rounded-xl border text-xs font-mono text-left transition-all cursor-pointer ${
                              formData.platformsUsed.includes(plat)
                                ? 'bg-brand-teal/20 border-brand-teal text-white font-bold'
                                : 'bg-brand-dark border-white/10 text-gray-400 hover:text-white'
                            }`}
                          >
                            {plat} {formData.platformsUsed.includes(plat) && '✓'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="bg-brand-dark/50 border border-white/10 rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-mono text-brand-teal uppercase tracking-wider">Existing Social Media Account Links / Handles (Optional)</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={formData.socialInstagram}
                          onChange={(e) => setFormData({ ...formData, socialInstagram: e.target.value })}
                          placeholder="Instagram page URL or @handle"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.socialFacebook}
                          onChange={(e) => setFormData({ ...formData, socialFacebook: e.target.value })}
                          placeholder="Facebook page URL"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.socialLinkedIn}
                          onChange={(e) => setFormData({ ...formData, socialLinkedIn: e.target.value })}
                          placeholder="LinkedIn company page URL"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.socialYouTube}
                          onChange={(e) => setFormData({ ...formData, socialYouTube: e.target.value })}
                          placeholder="YouTube channel URL"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={formData.socialGoogleBusiness}
                        onChange={(e) => setFormData({ ...formData, socialGoogleBusiness: e.target.value })}
                        placeholder="Google Business Profile / Maps link"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Which platform generates the most customers?</label>
                        <input
                          type="text"
                          value={formData.topCustomerPlatform}
                          onChange={(e) => setFormData({ ...formData, topCustomerPlatform: e.target.value })}
                          placeholder="e.g. Instagram, Google Search, Word of mouth, None yet"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">How many followers do you currently have?</label>
                        <input
                          type="text"
                          value={formData.followerCount}
                          onChange={(e) => setFormData({ ...formData, followerCount: e.target.value })}
                          placeholder="e.g. 0, 500, 10,000+"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Do you regularly publish content? *</label>
                        <select
                          required
                          value={formData.publishesContentRegularly}
                          onChange={(e) => setFormData({ ...formData, publishesContentRegularly: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-3 text-white focus:border-brand-teal outline-none text-xs"
                        >
                          <option value="">-- Select option --</option>
                          <option value="Yes, daily">Yes, daily</option>
                          <option value="Yes, weekly">Yes, weekly</option>
                          <option value="Occasionally">Occasionally</option>
                          <option value="Rarely">Rarely</option>
                          <option value="No">No</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Previously hired a digital marketing agency? *</label>
                        <select
                          required
                          value={formData.previouslyHiredAgency}
                          onChange={(e) => setFormData({ ...formData, previouslyHiredAgency: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-3 text-white focus:border-brand-teal outline-none text-xs"
                        >
                          <option value="">-- Select option --</option>
                          <option value="No">No</option>
                          <option value="Yes, currently working with one">Yes, currently working with one</option>
                          <option value="Yes, in the past">Yes, in the past</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Are you currently running paid ads? *</label>
                        <select
                          required
                          value={formData.runningPaidAds}
                          onChange={(e) => setFormData({ ...formData, runningPaidAds: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-3 text-white focus:border-brand-teal outline-none text-xs"
                        >
                          <option value="">-- Select option --</option>
                          <option value="No">No</option>
                          <option value="Yes, Meta Ads (Instagram / Facebook)">Yes, Meta Ads</option>
                          <option value="Yes, Google Ads">Yes, Google Ads</option>
                          <option value="Yes, Meta & Google Ads">Yes, Meta &amp; Google Ads</option>
                          <option value="Ran ads previously">Ran ads previously</option>
                        </select>
                      </div>
                    </div>

                    {formData.previouslyHiredAgency.startsWith('Yes') && (
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Previous Agency Experience / Feedback (Optional)</label>
                        <input
                          type="text"
                          value={formData.previousAgencyDetails}
                          onChange={(e) => setFormData({ ...formData, previousAgencyDetails: e.target.value })}
                          placeholder="Share what worked well or what challenges you faced..."
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    )}

                    <DocumentUploadField
                      label="Upload Existing Social Analytics / Past Ad Performance Report (Optional)"
                      hint="Upload screenshots or PDF exports from Instagram Insights, Google Analytics, or Meta Ads Manager"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.csv"
                      multiple
                      files={formData.digitalPresenceDocs}
                      onChange={(nextFiles) => setFormData({ ...formData, digitalPresenceDocs: nextFiles })}
                    />
                  </div>
                )}

                {/* Step 4: Marketing Objectives */}
                {step === 4 && (
                  <div className="space-y-5">
                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-2">
                        What do you want from S-CODERS? (Select multiple objectives)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {ALL_MARKETING_OBJECTIVES.map(obj => (
                          <button
                            type="button"
                            key={obj}
                            onClick={() => handleCheckboxToggle('selectedObjectives', obj)}
                            className={`p-2.5 rounded-xl border text-xs font-sans text-left transition-all cursor-pointer ${
                              formData.selectedObjectives.includes(obj)
                                ? 'bg-brand-teal/20 border-brand-teal text-white font-bold'
                                : 'bg-brand-dark border-white/10 text-gray-400 hover:text-white'
                            }`}
                          >
                            {obj} {formData.selectedObjectives.includes(obj) && '✓'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Primary Marketing Objective *</label>
                        <select
                          required
                          value={formData.primaryObjective}
                          onChange={(e) => setFormData({ ...formData, primaryObjective: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select primary objective --</option>
                          {ALL_MARKETING_OBJECTIVES.map(obj => (
                            <option key={obj} value={obj}>{obj}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Secondary Marketing Objective</label>
                        <select
                          value={formData.secondaryObjective}
                          onChange={(e) => setFormData({ ...formData, secondaryObjective: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select secondary objective (optional) --</option>
                          {ALL_MARKETING_OBJECTIVES.map(obj => (
                            <option key={obj} value={obj}>{obj}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Expected Results *</label>
                        <input
                          type="text"
                          required
                          value={formData.expectedResults}
                          onChange={(e) => setFormData({ ...formData, expectedResults: e.target.value })}
                          placeholder="e.g. Monthly leads, enquiries, or revenue goal"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Target Completion Date *</label>
                        <input
                          type="date"
                          required
                          value={formData.targetCompletionDate}
                          onChange={(e) => setFormData({ ...formData, targetCompletionDate: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-2">
                        Preferred Marketing Platforms (Select all preferred)
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {PREFERRED_PLATFORM_OPTIONS.map(plat => (
                          <button
                            type="button"
                            key={plat}
                            onClick={() => handleCheckboxToggle('preferredPlatforms', plat)}
                            className={`p-2.5 rounded-xl border text-xs font-mono text-left transition-all cursor-pointer ${
                              formData.preferredPlatforms.includes(plat)
                                ? 'bg-brand-teal/20 border-brand-teal text-white font-bold'
                                : 'bg-brand-dark border-white/10 text-gray-400 hover:text-white'
                            }`}
                          >
                            {plat} {formData.preferredPlatforms.includes(plat) && '✓'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 5: Target Audience Information */}
                {step === 5 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Target Age Group *</label>
                        <input
                          type="text"
                          required
                          value={formData.targetAgeGroup}
                          onChange={(e) => setFormData({ ...formData, targetAgeGroup: e.target.value })}
                          placeholder="e.g. 18 - 35 years"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Target Gender</label>
                        <select
                          value={formData.targetGender}
                          onChange={(e) => setFormData({ ...formData, targetGender: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select gender --</option>
                          <option value="All Genders">All Genders</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Custom / Specific">Custom / Specific</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Customer Type</label>
                        <input
                          type="text"
                          value={formData.customerType}
                          onChange={(e) => setFormData({ ...formData, customerType: e.target.value })}
                          placeholder="e.g. B2B Founders, Students, Retail Buyers"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Target Location (Cities / Regions) *</label>
                        <input
                          type="text"
                          required
                          value={formData.targetLocation}
                          onChange={(e) => setFormData({ ...formData, targetLocation: e.target.value })}
                          placeholder="e.g. Bengaluru, Karnataka, Pan-India"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Target Country *</label>
                        <input
                          type="text"
                          required
                          value={formData.targetCountry}
                          onChange={(e) => setFormData({ ...formData, targetCountry: e.target.value })}
                          placeholder="e.g. India, USA, UAE"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Target Audience</label>
                        <input
                          type="text"
                          value={formData.targetAudience}
                          onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                          placeholder="Describe your primary buyer segment"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Customer Income Range</label>
                        <input
                          type="text"
                          value={formData.customerIncomeRange}
                          onChange={(e) => setFormData({ ...formData, customerIncomeRange: e.target.value })}
                          placeholder="e.g. ₹30,000 - ₹1,50,000 / month"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Customer Interests</label>
                        <input
                          type="text"
                          value={formData.customerInterests}
                          onChange={(e) => setFormData({ ...formData, customerInterests: e.target.value })}
                          placeholder="e.g. Fitness, Technology, Fashion, Finance"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Customer Language</label>
                        <input
                          type="text"
                          value={formData.customerLanguage}
                          onChange={(e) => setFormData({ ...formData, customerLanguage: e.target.value })}
                          placeholder="e.g. English, Kannada, Hindi"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Who is your ideal customer? *</label>
                      <input
                        type="text"
                        required
                        value={formData.idealCustomerDesc}
                        onChange={(e) => setFormData({ ...formData, idealCustomerDesc: e.target.value })}
                        placeholder="Describe who benefits most from your product/service"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">What problem does your product solve? *</label>
                      <input
                        type="text"
                        required
                        value={formData.problemSolved}
                        onChange={(e) => setFormData({ ...formData, problemSolved: e.target.value })}
                        placeholder="Describe the core pain point you solve"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Why should customers choose your business? *</label>
                        <input
                          type="text"
                          required
                          value={formData.whyChooseUs}
                          onChange={(e) => setFormData({ ...formData, whyChooseUs: e.target.value })}
                          placeholder="Your key strength, pricing, quality, or speed"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">What motivates customers to purchase your product? *</label>
                        <input
                          type="text"
                          required
                          value={formData.purchaseMotivation}
                          onChange={(e) => setFormData({ ...formData, purchaseMotivation: e.target.value })}
                          placeholder="e.g. Trust, ROI, festive offers, urgency"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 6: Branding, Creative Preferences & All Asset Document Uploads */}
                {step === 6 && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Brand Name *</label>
                        <input
                          type="text"
                          required
                          value={formData.brandName}
                          onChange={(e) => setFormData({ ...formData, brandName: e.target.value })}
                          placeholder="Enter official brand name"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Brand Tagline</label>
                        <input
                          type="text"
                          value={formData.brandTagline}
                          onChange={(e) => setFormData({ ...formData, brandTagline: e.target.value })}
                          placeholder="Enter slogan or tagline (if any)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Brand Colour Preferences</label>
                        <input
                          type="text"
                          value={formData.brandColors}
                          onChange={(e) => setFormData({ ...formData, brandColors: e.target.value })}
                          placeholder="e.g. Navy Blue, Gold, Hex codes"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Font Preferences (If available)</label>
                        <input
                          type="text"
                          value={formData.fontPreferences}
                          onChange={(e) => setFormData({ ...formData, fontPreferences: e.target.value })}
                          placeholder="e.g. Montserrat, Poppins, Inter"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Preferred Design Style</label>
                        <input
                          type="text"
                          value={formData.preferredDesignStyle}
                          onChange={(e) => setFormData({ ...formData, preferredDesignStyle: e.target.value })}
                          placeholder="e.g. Bold typography, clean grid, editorial"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Preferred Language for Content</label>
                        <input
                          type="text"
                          value={formData.contentLanguage}
                          onChange={(e) => setFormData({ ...formData, contentLanguage: e.target.value })}
                          placeholder="e.g. English, Kannada, Hindi"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Competitor Brand References</label>
                        <input
                          type="text"
                          value={formData.competitorReferences}
                          onChange={(e) => setFormData({ ...formData, competitorReferences: e.target.value })}
                          placeholder="Brands whose style you admire"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-2">
                        What kind of brand identity do you want? *
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {BRAND_IDENTITY_OPTIONS.map((styleOpt) => (
                          <button
                            key={styleOpt}
                            type="button"
                            onClick={() => setFormData({ ...formData, brandIdentityType: styleOpt })}
                            className={`p-3 rounded-xl border text-xs font-mono text-left transition-all cursor-pointer ${
                              formData.brandIdentityType === styleOpt
                                ? 'bg-brand-teal/20 border-brand-teal text-white font-bold'
                                : 'bg-brand-dark border-white/10 text-gray-400 hover:text-white'
                            }`}
                          >
                            {styleOpt} {formData.brandIdentityType === styleOpt && '✓'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* All Required Document & Creative Media Uploads */}
                    <div className="pt-2 space-y-3 border-t border-white/10">
                      <p className="text-xs font-mono text-brand-teal uppercase tracking-widest font-bold">
                        Upload Brand Assets &amp; Creative Documents
                      </p>

                      <DocumentUploadField
                        label="1. Existing Company Logo"
                        hint="Upload your logo file (PNG, SVG, JPG, WebP, or PDF)"
                        accept=".png,.svg,.jpg,.jpeg,.webp,.pdf"
                        multiple
                        files={formData.logoFiles}
                        onChange={(nextFiles) => setFormData({ ...formData, logoFiles: nextFiles })}
                      />

                      <DocumentUploadField
                        label="2. Brand Guidelines PDF"
                        hint="Upload your official brand book or style guide PDF"
                        accept=".pdf"
                        files={formData.brandGuidelinesFiles}
                        onChange={(nextFiles) => setFormData({ ...formData, brandGuidelinesFiles: nextFiles })}
                      />

                      <DocumentUploadField
                        label="3. Product Images"
                        hint="Upload product photographs or catalog images (multiple allowed)"
                        accept="image/*,.pdf"
                        multiple
                        files={formData.productImagesFiles}
                        onChange={(nextFiles) => setFormData({ ...formData, productImagesFiles: nextFiles })}
                      />

                      <DocumentUploadField
                        label="4. Company Photographs"
                        hint="Upload office, workspace, store, or facility photographs (multiple allowed)"
                        accept="image/*"
                        multiple
                        files={formData.companyPhotosFiles}
                        onChange={(nextFiles) => setFormData({ ...formData, companyPhotosFiles: nextFiles })}
                      />

                      <DocumentUploadField
                        label="5. Team Photographs"
                        hint="Upload founder or team member portraits / group photos (multiple allowed)"
                        accept="image/*"
                        multiple
                        files={formData.teamPhotosFiles}
                        onChange={(nextFiles) => setFormData({ ...formData, teamPhotosFiles: nextFiles })}
                      />

                      <DocumentUploadField
                        label="6. Existing Promotional Videos"
                        hint="Upload promotional reels/videos (MP4, MOV, WebM) or share a cloud link below"
                        accept="video/*"
                        multiple
                        files={formData.promoVideosFiles}
                        onChange={(nextFiles) => setFormData({ ...formData, promoVideosFiles: nextFiles })}
                      />
                      <input
                        type="url"
                        value={formData.promoVideosLink}
                        onChange={(e) => setFormData({ ...formData, promoVideosLink: e.target.value })}
                        placeholder="Optional: Google Drive / YouTube link to promotional videos"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                      />

                      <DocumentUploadField
                        label="7. Previous Advertisement Designs"
                        hint="Upload previous ad creatives, banners, flyers, or campaign PDFs"
                        accept="image/*,.pdf"
                        multiple
                        files={formData.previousAdDesignsFiles}
                        onChange={(nextFiles) => setFormData({ ...formData, previousAdDesignsFiles: nextFiles })}
                      />
                    </div>
                  </div>
                )}

                {/* Step 7: Advertisement & Marketing Budget */}
                {step === 7 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Budget Category *</label>
                        <select
                          required
                          value={formData.budgetCategory}
                          onChange={(e) => setFormData({ ...formData, budgetCategory: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select budget category --</option>
                          <option value="Starter / Small Business">Starter / Small Business</option>
                          <option value="Growth / Mid-Market">Growth / Mid-Market</option>
                          <option value="Enterprise / High Scale">Enterprise / High Scale</option>
                          <option value="Custom Budget Allocation">Custom Budget Allocation</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Total Monthly Marketing Budget (₹) *</label>
                        <input
                          type="number"
                          required
                          min={0}
                          value={formData.monthlyBudget}
                          onChange={(e) => setFormData({ ...formData, monthlyBudget: e.target.value })}
                          placeholder="Enter monthly budget in INR"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="bg-brand-dark/50 border border-white/10 rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-mono text-brand-teal uppercase tracking-wider">Channel-Wise Monthly Allocation (Optional ₹ Estimates)</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <input
                          type="text"
                          value={formData.budgetSocialMedia}
                          onChange={(e) => setFormData({ ...formData, budgetSocialMedia: e.target.value })}
                          placeholder="Social media management (₹)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.budgetGoogleAds}
                          onChange={(e) => setFormData({ ...formData, budgetGoogleAds: e.target.value })}
                          placeholder="Google Ads budget (₹)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.budgetMetaAds}
                          onChange={(e) => setFormData({ ...formData, budgetMetaAds: e.target.value })}
                          placeholder="Meta Ads budget (₹)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.budgetInfluencer}
                          onChange={(e) => setFormData({ ...formData, budgetInfluencer: e.target.value })}
                          placeholder="Influencer marketing (₹)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.budgetContentProduction}
                          onChange={(e) => setFormData({ ...formData, budgetContentProduction: e.target.value })}
                          placeholder="Content production (₹)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                        <input
                          type="text"
                          value={formData.budgetSeo}
                          onChange={(e) => setFormData({ ...formData, budgetSeo: e.target.value })}
                          placeholder="SEO budget (₹)"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={formData.budgetOtherCampaigns}
                        onChange={(e) => setFormData({ ...formData, budgetOtherCampaigns: e.target.value })}
                        placeholder="Other campaigns budget / notes (Email, WhatsApp, Offline events, etc.)"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-3.5 py-2.5 text-white focus:border-brand-teal outline-none text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Preferred Monthly Marketing Package</label>
                        <select
                          value={formData.preferredPackage}
                          onChange={(e) => setFormData({ ...formData, preferredPackage: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select preferred package --</option>
                          <option value="Starter Growth Package">Starter Growth Package</option>
                          <option value="Growth Accelerator Package">Growth Accelerator Package</option>
                          <option value="Performance & Lead Engine">Performance &amp; Lead Engine</option>
                          <option value="Enterprise Full-Stack Growth">Enterprise Full-Stack Growth</option>
                          <option value="Custom Proposal Required">Custom Proposal Required</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Campaign Duration *</label>
                        <input
                          type="text"
                          required
                          value={formData.campaignDuration}
                          onChange={(e) => setFormData({ ...formData, campaignDuration: e.target.value })}
                          placeholder="e.g. 3 Months, 6 Months, 1 Year"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Expected Cost Per Lead (If known)</label>
                        <input
                          type="text"
                          value={formData.expectedCpl}
                          onChange={(e) => setFormData({ ...formData, expectedCpl: e.target.value })}
                          placeholder="e.g. ₹150 - ₹300"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Expected Sales Target</label>
                        <input
                          type="text"
                          value={formData.expectedSalesTarget}
                          onChange={(e) => setFormData({ ...formData, expectedSalesTarget: e.target.value })}
                          placeholder="e.g. 100 orders/mo or ₹5L revenue"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Who Will Approve Ad Expenditure?</label>
                        <input
                          type="text"
                          value={formData.adSpendApprover}
                          onChange={(e) => setFormData({ ...formData, adSpendApprover: e.target.value })}
                          placeholder="Name & role of budget approver"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 8: Competitor Information */}
                {step === 8 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Name of Competitor 1 *</label>
                        <input
                          type="text"
                          required
                          value={formData.competitor1Name}
                          onChange={(e) => setFormData({ ...formData, competitor1Name: e.target.value })}
                          placeholder="Enter primary competitor name"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Competitor Website</label>
                        <input
                          type="text"
                          value={formData.competitor1Website}
                          onChange={(e) => setFormData({ ...formData, competitor1Website: e.target.value })}
                          placeholder="https://competitor-website.com"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Competitor Instagram Page</label>
                        <input
                          type="text"
                          value={formData.competitor1Instagram}
                          onChange={(e) => setFormData({ ...formData, competitor1Instagram: e.target.value })}
                          placeholder="Competitor Instagram URL or @handle"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Competitor Facebook Page</label>
                        <input
                          type="text"
                          value={formData.competitor1Facebook}
                          onChange={(e) => setFormData({ ...formData, competitor1Facebook: e.target.value })}
                          placeholder="Competitor Facebook page URL"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Competitor LinkedIn Page</label>
                        <input
                          type="text"
                          value={formData.competitor1LinkedIn}
                          onChange={(e) => setFormData({ ...formData, competitor1LinkedIn: e.target.value })}
                          placeholder="Competitor LinkedIn page URL"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Competitor YouTube Channel</label>
                        <input
                          type="text"
                          value={formData.competitor1YouTube}
                          onChange={(e) => setFormData({ ...formData, competitor1YouTube: e.target.value })}
                          placeholder="Competitor YouTube channel URL"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Other Competing Brands</label>
                      <input
                        type="text"
                        value={formData.otherCompetitors}
                        onChange={(e) => setFormData({ ...formData, otherCompetitors: e.target.value })}
                        placeholder="List any other competing brands separated by commas"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">What do you like about your competitors&apos; marketing?</label>
                        <textarea
                          rows={2}
                          value={formData.competitorLikes}
                          onChange={(e) => setFormData({ ...formData, competitorLikes: e.target.value })}
                          placeholder="Design style, reels, offers, tone..."
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">What do you dislike or want to avoid?</label>
                        <textarea
                          rows={2}
                          value={formData.competitorDislikes}
                          onChange={(e) => setFormData({ ...formData, competitorDislikes: e.target.value })}
                          placeholder="Spammy ads, generic posts, pricing approach..."
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-2.5 text-white focus:border-brand-teal outline-none text-sm resize-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">What makes your business better than competitors? *</label>
                      <input
                        type="text"
                        required
                        value={formData.businessDifferentiator}
                        onChange={(e) => setFormData({ ...formData, businessDifferentiator: e.target.value })}
                        placeholder="Describe your competitive advantage"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                      />
                    </div>

                    <DocumentUploadField
                      label="Upload Competitor Ad Reference Screenshots or Benchmark PDF (Optional)"
                      hint="Share competitor ad examples or benchmark documents"
                      accept="image/*,.pdf"
                      multiple
                      files={formData.competitorDocsFiles}
                      onChange={(nextFiles) => setFormData({ ...formData, competitorDocsFiles: nextFiles })}
                    />
                  </div>
                )}

                {/* Step 9: Content & Communication Preferences */}
                {step === 9 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Preferred Posting Frequency *</label>
                        <select
                          required
                          value={formData.postingFrequency}
                          onChange={(e) => setFormData({ ...formData, postingFrequency: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select posting frequency --</option>
                          <option value="Daily Posts & Stories">Daily Posts &amp; Stories</option>
                          <option value="4-5 Posts + Reels / Week">4-5 Posts + Reels / Week</option>
                          <option value="3 Posts / Week">3 Posts / Week</option>
                          <option value="1-2 Posts / Week">1-2 Posts / Week</option>
                          <option value="Campaign-Based / Custom">Campaign-Based / Custom</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Preferred Communication Channel *</label>
                        <select
                          required
                          value={formData.preferredCommChannel}
                          onChange={(e) => setFormData({ ...formData, preferredCommChannel: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select communication channel --</option>
                          <option value="WhatsApp & Email">WhatsApp &amp; Email</option>
                          <option value="WhatsApp">WhatsApp</option>
                          <option value="Email">Email</option>
                          <option value="Phone / Video Call">Phone / Video Call</option>
                          <option value="Client Portal">Client Portal</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">WhatsApp Number for Approvals</label>
                        <input
                          type="tel"
                          value={formData.whatsappContact}
                          onChange={(e) => setFormData({ ...formData, whatsappContact: e.target.value })}
                          placeholder="WhatsApp contact for updates"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Email for Monthly Reports</label>
                        <input
                          type="email"
                          value={formData.emailContact}
                          onChange={(e) => setFormData({ ...formData, emailContact: e.target.value })}
                          placeholder="Reports & invoice email"
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Reporting Frequency</label>
                        <select
                          value={formData.reportingFrequency}
                          onChange={(e) => setFormData({ ...formData, reportingFrequency: e.target.value })}
                          className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                        >
                          <option value="">-- Select frequency --</option>
                          <option value="Weekly">Weekly</option>
                          <option value="Bi-Weekly">Bi-Weekly</option>
                          <option value="Monthly">Monthly</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-2">Select Content Types You Need</label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {CONTENT_TYPE_OPTIONS.map(ct => (
                          <button
                            key={ct}
                            type="button"
                            onClick={() => handleCheckboxToggle('selectedContentTypes', ct)}
                            className={`p-2.5 rounded-xl border text-xs font-mono text-left transition-all cursor-pointer ${
                              formData.selectedContentTypes.includes(ct)
                                ? 'bg-brand-teal/20 border-brand-teal text-white font-bold'
                                : 'bg-brand-dark border-white/10 text-gray-400 hover:text-white'
                            }`}
                          >
                            {ct} {formData.selectedContentTypes.includes(ct) && '✓'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <DocumentUploadField
                      label="Upload Existing Content Calendar / Script Drafts / Product Catalog PDF (Optional)"
                      hint="Accepted: PDF, DOC, DOCX, XLSX, CSV, PNG, JPG"
                      accept=".pdf,.doc,.docx,.xlsx,.csv,.png,.jpg,.jpeg"
                      multiple
                      files={formData.contentCalendarDocsFiles}
                      onChange={(nextFiles) => setFormData({ ...formData, contentCalendarDocsFiles: nextFiles })}
                    />
                  </div>
                )}

                {/* Step 10: Legal Permissions, Authorization & Agreements */}
                {step === 10 && (
                  <div className="space-y-4">
                    <p className="text-xs text-gray-400 font-sans">
                      Confirm your authorization and permissions to enable S-CODERS to initiate your digital marketing campaigns securely in compliance with Indian DPDP Act regulations and advertising platform policies:
                    </p>

                    <div>
                      <label className="block text-xs font-mono text-gray-300 uppercase tracking-wider mb-1">Authorized Signatory Full Name *</label>
                      <input
                        type="text"
                        required
                        value={formData.authorizedSignatoryName}
                        onChange={(e) => setFormData({ ...formData, authorizedSignatoryName: e.target.value })}
                        placeholder="Enter full legal name of authorized signatory"
                        className="w-full bg-brand-dark border border-white/15 rounded-xl px-4 py-3 text-white focus:border-brand-teal outline-none text-sm"
                      />
                    </div>

                    <DocumentUploadField
                      label="Upload Business Registration / GST Certificate / Brand Authorization Letter (Optional)"
                      hint="Upload official verification document if required for ad account onboarding (PDF, PNG, JPG)"
                      accept=".pdf,.png,.jpg,.jpeg"
                      multiple
                      files={formData.legalAuthDocsFiles}
                      onChange={(nextFiles) => setFormData({ ...formData, legalAuthDocsFiles: nextFiles })}
                    />

                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-2">
                      {[
                        { key: 'permManageAccounts', label: 'Permission to manage specified social media accounts via official platform APIs.' },
                        { key: 'permPublishContent', label: 'Permission to create and publish approved marketing content.' },
                        { key: 'permUseAssets', label: 'Permission to use supplied logos, product images, and brand assets.' },
                        { key: 'permBudgetApproval', label: 'Approval of advertising budgets, spend caps, and expenditure approvers.' },
                        { key: 'agreeServiceCharges', label: 'Agreement on S-CODERS service charges and retainer terms.' },
                        { key: 'agreePaymentTerms', label: 'Agreement on advance payment terms before campaign launch.' },
                        { key: 'agreeOwnershipTerms', label: 'Content ownership and intellectual property licensing terms.' },
                        { key: 'agreePrivacyConsent', label: 'Data processing, DPDP Act privacy consent, and consent audit logs.' },
                        { key: 'agreeRefundPolicy', label: 'Acknowledgment of platform ad-spend non-refundability and campaign cancellation terms.' },
                        { key: 'agreeLegalClaims', label: 'Confirmation that supplied materials and product claims comply with advertising laws.' }
                      ].map(item => (
                        <label key={item.key} className="flex items-start gap-3 p-3 bg-brand-dark/80 border border-white/10 rounded-xl cursor-pointer hover:border-brand-teal/40">
                          <input
                            type="checkbox"
                            required
                            checked={(formData as any)[item.key]}
                            onChange={(e) => setFormData({ ...formData, [item.key]: e.target.checked })}
                            className="mt-0.5 w-4 h-4 rounded accent-brand-teal cursor-pointer"
                          />
                          <span className="text-xs text-gray-200 font-sans leading-normal">{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {formError && (
                  <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-xs font-mono text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Navigation Buttons */}
                <div className="flex justify-between items-center pt-4 border-t border-white/10">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={() => { setFormError(null); setStep(step - 1); }}
                      className="px-6 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs font-mono text-gray-300 hover:text-white cursor-pointer"
                    >
                      Previous Step
                    </button>
                  ) : <div />}

                  {step < 10 ? (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="px-8 py-3 bg-brand-teal text-brand-dark font-bold rounded-xl text-xs font-mono uppercase tracking-wider cursor-pointer shadow-lg hover:bg-white transition-all"
                    >
                      Next Step
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-8 py-3 bg-gradient-to-r from-brand-teal to-blue-500 text-brand-dark font-black rounded-xl text-xs font-mono uppercase tracking-wider cursor-pointer shadow-xl hover:opacity-90 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {submitting ? 'Generating UID & Sending Email...' : 'SUBMIT APPLICATION'}
                    </button>
                  )}
                </div>

              </form>
            )}
          </motion.div>
        )}

      </div>
    </div>
  );
}
