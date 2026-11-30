import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Key,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  Copy,
  Check,
  Sparkles,
  Lock,
  UserCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AppUser } from '../types';

type AdminId = 'shreyas' | 'lokesh' | 'bhuvan';

interface AdminStatusItem {
  id: AdminId;
  name: string;
  roleTitle: string;
  email: string;
  aliases: string[];
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
  updatedAt: string | null;
}

interface AdminAuthGateProps {
  onSuccess: (adminUser: AppUser, token: string) => void;
  compact?: boolean;
  onCancel?: () => void;
}

const ADMIN_DEFAULTS: { id: AdminId; name: string; roleTitle: string; email: string }[] = [
  { id: 'shreyas', name: 'Shreyas M.', roleTitle: 'Founder & CEO — S-CODERS', email: 'shreyas@scoders.com' },
  { id: 'lokesh', name: 'Lokesh A.', roleTitle: 'Co-Founder — S-CODERS', email: 'lokesh@scoders.com' },
  { id: 'bhuvan', name: 'Bhuvan M.', roleTitle: 'Tech Lead • Backend & AI', email: 'bhuvan@scoders.com' },
];

function generateBrowserPasscode(prefix: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
  const bytes = new Uint8Array(8);
  window.crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}-${suffix}`;
}

export default function AdminAuthGate({ onSuccess, compact = false, onCancel }: AdminAuthGateProps) {
  const [mode, setMode] = useState<'loading' | 'login' | 'setup' | 'recover'>('loading');
  const [adminStatuses, setAdminStatuses] = useState<AdminStatusItem[]>([]);
  const [recoveryEmails, setRecoveryEmails] = useState<string[]>([
    'scoders82@gmail.com',
    'bhuvanmbhuvanm15@gmail.com',
  ]);

  // Standard Login state
  const [identifier, setIdentifier] = useState('bhuvan');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-Run Setup / OTP Reset passcodes state for all 3 admins
  const [setupPasscodes, setSetupPasscodes] = useState<Record<AdminId, string>>({
    shreyas: '',
    lokesh: '',
    bhuvan: '',
  });
  const [showSetupPasswords, setShowSetupPasswords] = useState(true);
  const [loginAsAdmin, setLoginAsAdmin] = useState<AdminId>('bhuvan');
  const [copiedBundle, setCopiedBundle] = useState(false);

  // Official OTP Recovery state
  const [recoveryEmail, setRecoveryEmail] = useState('scoders82@gmail.com');
  const [recoveryStep, setRecoveryStep] = useState<'email' | 'otp'>('email');
  const [recoveryOtp, setRecoveryOtp] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadStatus = async () => {
    try {
      const res = await fetch('/api/auth/admin/status');
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.admins)) {
        setAdminStatuses(data.admins);
        if (Array.isArray(data.recoveryEmails) && data.recoveryEmails.length > 0) {
          setRecoveryEmails(data.recoveryEmails);
          setRecoveryEmail(data.recoveryEmails[0]);
        }
        setMode(data.needsInitialSetup ? 'setup' : 'login');
      } else {
        setMode('login');
      }
    } catch {
      setMode('login');
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleSuggestPasscodes = () => {
    setSetupPasscodes({
      shreyas: generateBrowserPasscode('SC-Shreyas'),
      lokesh: generateBrowserPasscode('SC-Lokesh'),
      bhuvan: generateBrowserPasscode('SC-Bhuvan'),
    });
    setShowSetupPasswords(true);
    setErrorMsg('');
  };

  const handleCopyCredentialsBundle = () => {
    const lines = ADMIN_DEFAULTS.map((adm) => {
      const pass = setupPasscodes[adm.id] || '(Environment / Unchanged)';
      return `${adm.name} (${adm.roleTitle})\n  ID: ${adm.id} | Email: ${adm.email}\n  Passcode: ${pass}`;
    }).join('\n\n');
    navigator.clipboard.writeText(lines);
    setCopiedBundle(true);
    setTimeout(() => setCopiedBundle(false), 2500);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSuccessMsg('');

    const cleanId = identifier.trim();
    if (!cleanId || !password) {
      setErrorMsg('Please enter your Admin ID / Email and Security Password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanId, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 403 && data?.needsSetup) {
        setErrorMsg('');
        setSuccessMsg('Initial setup required: choose passcodes for all 3 admin accounts below.');
        setMode('setup');
        return;
      }

      if (!res.ok || !data?.success || !data?.user || !data?.token) {
        setErrorMsg(data?.error || 'Invalid Admin ID or Security Password.');
        return;
      }

      const adminUser: AppUser = {
        uid: data.user.uid,
        name: data.user.name,
        email: data.user.email,
        role: 'admin',
        company: data.user.company || 'S-CODERS • Bharat Tech Developers',
        phone: data.user.phone || '+91 6363905989',
        createdAt: data.user.createdAt || new Date().toISOString(),
      };

      setSuccessMsg(`Welcome Administrator: ${adminUser.name}`);
      onSuccess(adminUser, data.token);
    } catch {
      setErrorMsg('Unable to reach admin authentication service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSuccessMsg('');

    const unclaimed = adminStatuses.length > 0
      ? adminStatuses.filter((a) => a.source === 'unclaimed')
      : ADMIN_DEFAULTS;

    for (const adm of unclaimed) {
      const p = (setupPasscodes[adm.id] || '').trim();
      if (p.length < 6) {
        setErrorMsg(`Please set a passcode of at least 6 characters for ${adm.name} (${adm.id}).`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcodes: {
            shreyas: setupPasscodes.shreyas.trim(),
            lokesh: setupPasscodes.lokesh.trim(),
            bhuvan: setupPasscodes.bhuvan.trim(),
          },
          loginAs: loginAsAdmin,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success || !data?.user || !data?.token) {
        if (data?.alreadyConfigured) {
          setMode('login');
        }
        setErrorMsg(data?.error || 'Failed to save initial admin credentials.');
        return;
      }

      const adminUser: AppUser = {
        uid: data.user.uid,
        name: data.user.name,
        email: data.user.email,
        role: 'admin',
        company: data.user.company || 'S-CODERS • Bharat Tech Developers',
        phone: data.user.phone || '+91 6363905989',
        createdAt: data.user.createdAt || new Date().toISOString(),
      };

      setSuccessMsg(`All 3 admin accounts activated! Signing in as ${adminUser.name}.`);
      onSuccess(adminUser, data.token);
    } catch {
      setErrorMsg('Unable to save admin credentials. Please check server connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestAdminOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = recoveryEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Select or enter an authorized executive Gmail address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/recovery/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Could not send admin verification OTP.');
        return;
      }
      setSuccessMsg(data.message || `6-digit verification OTP sent to ${cleanEmail}.`);
      setRecoveryStep('otp');
    } catch {
      setErrorMsg('Unable to reach OTP dispatch server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAdminOtpReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (recoveryOtp.trim().length < 6) {
      setErrorMsg('Enter the 6-digit verification code from your inbox.');
      return;
    }

    const payloadPasscodes: Partial<Record<AdminId, string>> = {};
    for (const adm of ADMIN_DEFAULTS) {
      const val = setupPasscodes[adm.id].trim();
      if (val) {
        if (val.length < 6) {
          setErrorMsg(`New passcode for ${adm.name} must be at least 6 characters.`);
          return;
        }
        payloadPasscodes[adm.id] = val;
      }
    }

    if (Object.keys(payloadPasscodes).length === 0) {
      setErrorMsg('Enter at least one new passcode (or click Suggest Strong Passcodes) to update.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/admin/recovery/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recoveryEmail.trim().toLowerCase(),
          otp: recoveryOtp.trim(),
          passcodes: payloadPasscodes,
          loginAs: loginAsAdmin,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.user || !data?.token) {
        setErrorMsg(data?.error || 'Invalid OTP or credential reset failed.');
        return;
      }

      const adminUser: AppUser = {
        uid: data.user.uid,
        name: data.user.name,
        email: data.user.email,
        role: 'admin',
        company: data.user.company || 'S-CODERS • Bharat Tech Developers',
        phone: data.user.phone || '+91 6363905989',
        createdAt: data.user.createdAt || new Date().toISOString(),
      };

      setSuccessMsg(`Admin credentials updated! Signing in as ${adminUser.name}.`);
      onSuccess(adminUser, data.token);
    } catch {
      setErrorMsg('Unable to complete admin credential reset right now.');
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'loading') {
    return (
      <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-brand-teal/20 border-t-brand-teal animate-spin" />
        <p className="text-[11px] font-mono text-gray-400 uppercase tracking-widest">
          Checking Admin Security Status...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Feedback Banners */}
      <AnimatePresence mode="wait">
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3.5 rounded-xl border border-red-500/20 bg-red-500/10 text-xs text-red-300 font-mono"
          >
            ⚠ {errorMsg}
          </motion.div>
        )}
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3.5 rounded-xl border border-brand-teal/30 bg-brand-teal/10 text-xs text-brand-teal font-mono"
          >
            ✓ {successMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= MODE 1: FIRST-RUN 3-ADMIN SETUP ================= */}
      {mode === 'setup' && (
        <form onSubmit={handleSetupSubmit} className="space-y-4">
          <div className="p-4 rounded-2xl bg-brand-teal/10 border border-brand-teal/25 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-brand-teal text-xs font-mono font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>First-Run Admin Activation (3 Accounts)</span>
              </div>
              <button
                type="button"
                onClick={handleSuggestPasscodes}
                className="px-2.5 py-1 rounded-lg bg-brand-teal text-brand-dark text-[10px] font-mono font-bold uppercase hover:bg-white transition-colors cursor-pointer"
              >
                Generate Strong Passcodes
              </button>
            </div>
            <p className="text-[11px] text-gray-300 leading-relaxed">
              Set passcodes for Shreyas M., Lokesh A., and Bhuvan M. Passcodes are hashed with scrypt on the server and this one-time setup locks automatically once saved.
            </p>
          </div>

          <div className="space-y-3">
            {ADMIN_DEFAULTS.map((adm) => {
              const statusItem = adminStatuses.find((s) => s.id === adm.id);
              const isLocked = statusItem && statusItem.source !== 'unclaimed';
              return (
                <div
                  key={adm.id}
                  className="p-3.5 rounded-xl bg-brand-dark/70 border border-white/10 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-2">
                        <span>{adm.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-brand-teal border border-white/10">
                          ID: {adm.id}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-gray-400">
                        {adm.roleTitle} • {adm.email}
                      </div>
                    </div>
                    {isLocked && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        Already Active ({statusItem.source})
                      </span>
                    )}
                  </div>

                  {!isLocked && (
                    <div className="relative">
                      <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                      <input
                        type={showSetupPasswords ? 'text' : 'password'}
                        placeholder={`Set new passcode for ${adm.id} (min 6 chars)`}
                        value={setupPasscodes[adm.id]}
                        onChange={(e) =>
                          setSetupPasscodes((prev) => ({ ...prev, [adm.id]: e.target.value }))
                        }
                        required
                        minLength={6}
                        className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 pl-10 pr-10 text-xs text-white font-mono focus:outline-none focus:border-brand-teal"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setShowSetupPasswords((s) => !s)}
              className="text-gray-400 hover:text-white font-mono flex items-center gap-1.5 cursor-pointer"
            >
              {showSetupPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showSetupPasswords ? 'Hide Passcodes' : 'Show Passcodes'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyCredentialsBundle}
              className="text-brand-teal hover:text-white font-mono flex items-center gap-1.5 cursor-pointer"
            >
              {copiedBundle ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedBundle ? 'Copied All 3 Credentials!' : 'Copy All 3 Credentials'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-mono uppercase tracking-widest text-gray-400 block font-bold">
              Enter Console Immediately As
            </label>
            <div className="grid grid-cols-3 gap-2">
              {ADMIN_DEFAULTS.map((adm) => (
                <button
                  key={adm.id}
                  type="button"
                  onClick={() => setLoginAsAdmin(adm.id)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-mono font-bold border transition-all cursor-pointer ${
                    loginAsAdmin === adm.id
                      ? 'bg-brand-teal text-brand-dark border-brand-teal'
                      : 'bg-brand-dark/60 text-gray-300 border-white/10 hover:border-white/30'
                  }`}
                >
                  {adm.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-brand-teal hover:bg-white text-brand-dark font-display font-bold tracking-wider text-xs sm:text-sm rounded-xl uppercase transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? 'Activating & Signing In...' : 'Activate All 3 Admin Credentials'}</span>
          </button>
        </form>
      )}

      {/* ================= MODE 2: STANDARD ADMIN LOGIN ================= */}
      {mode === 'login' && (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          {/* Quick-Select Official Admin IDs */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-widest text-gray-400 font-bold">
              Select Admin Profile (3 Authorized Executives)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ADMIN_DEFAULTS.map((adm) => {
                const isSelected =
                  identifier.trim().toLowerCase() === adm.id ||
                  identifier.trim().toLowerCase() === adm.email;
                return (
                  <button
                    key={adm.id}
                    type="button"
                    onClick={() => {
                      setIdentifier(adm.id);
                      setErrorMsg('');
                    }}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-brand-teal/15 border-brand-teal text-white'
                        : 'bg-brand-dark/60 border-white/10 text-gray-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-[11px] font-bold flex items-center justify-between">
                      <span>{adm.name}</span>
                      {isSelected && <UserCheck className="w-3 h-3 text-brand-teal" />}
                    </div>
                    <div className="text-[9px] font-mono text-gray-400 truncate">{adm.id}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-mono uppercase tracking-widest text-gray-400 block font-bold">
              Admin Username / ID or Email
            </label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="shreyas, lokesh, or bhuvan (@scoders.com)"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                className="w-full bg-brand-dark/70 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-sm text-white focus:outline-none focus:border-brand-teal transition-all placeholder:text-gray-600 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-mono uppercase tracking-widest text-gray-400 block font-bold">
                Security Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setMode('recover');
                  setRecoveryStep('email');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="text-[10px] font-mono text-brand-teal hover:underline cursor-pointer"
              >
                Reset Passcodes via Gmail OTP?
              </button>
            </div>
            <div className="relative">
              <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-brand-dark/70 border border-white/10 rounded-xl py-3 pl-12 pr-12 text-sm text-white focus:outline-none focus:border-brand-teal transition-all placeholder:text-gray-600 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 focus:outline-none cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full ${compact ? 'py-3.5' : 'py-4'} bg-brand-teal hover:bg-white text-brand-dark font-display font-bold tracking-wider text-xs sm:text-sm rounded-xl uppercase transition-all duration-300 shadow-xl shadow-brand-teal/10 flex items-center justify-center gap-2 group cursor-pointer focus:outline-none disabled:opacity-50`}
          >
            <span>{submitting ? 'Verifying on Server...' : 'Authorize Admin Console'}</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>

          <div className="pt-3 border-t border-white/5 flex flex-col gap-2 text-center">
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono text-gray-500 uppercase tracking-wider">
              <Lock className="w-3.5 h-3.5 text-brand-teal" />
              <span>Server-Verified Scrypt Admin Authentication</span>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="text-[10px] font-mono text-gray-400 hover:text-white cursor-pointer"
              >
                Back to Portal
              </button>
            )}
          </div>
        </form>
      )}

      {/* ================= MODE 3: OFFICIAL GMAIL OTP RESET ================= */}
      {mode === 'recover' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-brand-teal/5 border border-brand-teal/20 text-xs text-gray-300 leading-relaxed">
            Verify ownership via an official executive inbox (
            <span className="text-brand-teal font-mono font-bold">scoders82@gmail.com</span> or{' '}
            <span className="text-brand-teal font-mono font-bold">bhuvanmbhuvanm15@gmail.com</span>
            ) to set new passcodes for all 3 admins.
          </div>

          {recoveryStep === 'email' ? (
            <form onSubmit={handleRequestAdminOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase tracking-widest text-gray-400 block font-bold">
                  Authorized Executive Recovery Email
                </label>
                <div className="flex gap-2">
                  {recoveryEmails.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setRecoveryEmail(em)}
                      className={`flex-1 py-2 px-2.5 rounded-xl text-[10px] font-mono border truncate cursor-pointer ${
                        recoveryEmail.toLowerCase() === em.toLowerCase()
                          ? 'bg-brand-teal/15 border-brand-teal text-brand-teal font-bold'
                          : 'bg-brand-dark/60 border-white/10 text-gray-400'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <input
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  required
                  className="w-full bg-brand-dark/70 border border-white/10 rounded-xl py-2.5 px-4 text-xs text-white font-mono focus:outline-none focus:border-brand-teal"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="px-4 py-3 bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 rounded-xl text-xs font-mono uppercase cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 bg-brand-teal hover:bg-white text-brand-dark font-display font-bold tracking-wider text-xs rounded-xl uppercase transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
                  <span>{submitting ? 'Sending OTP...' : 'Send 6-Digit Admin OTP'}</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyAdminOtpReset} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase tracking-widest text-gray-400 block font-bold">
                  6-Digit Verification Code ({recoveryEmail})
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. 482910"
                  value={recoveryOtp}
                  onChange={(e) => setRecoveryOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  className="w-full bg-brand-dark/70 border border-brand-teal/40 rounded-xl py-3 px-4 text-center text-base font-mono font-bold tracking-[0.35em] text-white focus:outline-none focus:border-brand-teal"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-widest text-gray-400 font-bold">
                  New Passcodes (leave blank to keep existing)
                </span>
                <button
                  type="button"
                  onClick={handleSuggestPasscodes}
                  className="px-2.5 py-1 rounded-lg bg-brand-teal/20 text-brand-teal border border-brand-teal/30 text-[10px] font-mono font-bold hover:bg-brand-teal hover:text-brand-dark transition-colors cursor-pointer"
                >
                  Suggest All 3
                </button>
              </div>

              <div className="space-y-2">
                {ADMIN_DEFAULTS.map((adm) => (
                  <div key={adm.id} className="flex items-center gap-2">
                    <span className="w-20 text-[11px] font-mono text-gray-300 shrink-0">
                      {adm.id}
                    </span>
                    <input
                      type={showSetupPasswords ? 'text' : 'password'}
                      placeholder={`New passcode for ${adm.name}`}
                      value={setupPasscodes[adm.id]}
                      onChange={(e) =>
                        setSetupPasscodes((prev) => ({ ...prev, [adm.id]: e.target.value }))
                      }
                      className="flex-1 bg-brand-dark/70 border border-white/10 rounded-xl py-2 px-3 text-xs text-white font-mono focus:outline-none focus:border-brand-teal"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => setShowSetupPasswords((s) => !s)}
                  className="text-gray-400 hover:text-white font-mono cursor-pointer"
                >
                  {showSetupPasswords ? 'Hide Passcodes' : 'Show Passcodes'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyCredentialsBundle}
                  className="text-brand-teal hover:text-white font-mono flex items-center gap-1 cursor-pointer"
                >
                  {copiedBundle ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedBundle ? 'Copied All 3!' : 'Copy All 3 Credentials'}</span>
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRecoveryStep('email')}
                  className="px-4 py-3 bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 rounded-xl text-xs font-mono uppercase cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 bg-brand-teal hover:bg-white text-brand-dark font-display font-bold tracking-wider text-xs rounded-xl uppercase transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{submitting ? 'Updating...' : 'Verify OTP & Activate Passcodes'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
