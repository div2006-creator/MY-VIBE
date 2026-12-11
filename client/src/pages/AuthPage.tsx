import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogIn,
  Lock,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { VibeWordmark } from '../components/VibeWordmark';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (!loginId.trim() || !password) {
        throw new Error('Please enter both ID and password');
      }

      await login(loginId.trim(), password);
      setSuccessMsg('Session verified. Entering VIBE.');
      setTimeout(() => {
        navigate('/home');
      }, 300);
    } catch (err: any) {
      setErrorMsg(err.message || 'Invalid ID or Password. Please try again.');
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const isLockout =
    errorMsg.toLowerCase().includes('locked') || errorMsg.toLowerCase().includes('lockout');

  return (
    <div className="min-h-screen bg-[#0E0E0C] text-[#F5F0E6] flex items-center justify-center px-5 py-12 sm:px-8 lg:px-14 relative overflow-hidden select-none">
      {/* Subtle architectural grid lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #F5F0E6 1px, transparent 1px), linear-gradient(to bottom, #F5F0E6 1px, transparent 1px)',
          backgroundSize: '88px 88px',
        }}
      />

      <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center relative z-10">
        {/* Left Editorial Manifesto Column */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="lg:col-span-7 space-y-6"
        >
          <VibeWordmark size="lg" showTagline />

          <div className="pt-4 space-y-4">
            <p className="font-mono-spec text-[11px] uppercase tracking-[0.22em] text-[#E85D2A]">
              INDEPENDENT AUDIO CULTURE // ISSUE 01
            </p>
            <h1 className="font-display text-4xl sm:text-6xl xl:text-7xl font-extrabold leading-[0.94] tracking-[-0.04em] text-[#F5F0E6]">
              FIND YOUR <br />
              <span className="font-serif italic font-normal text-[#E85D2A] tracking-normal">
                OWN FREQUENCY.
              </span>
            </h1>
            <p className="text-base sm:text-lg text-[#C8C0B2] max-w-xl leading-relaxed font-light">
              Not everything needs a genre. Sometimes, you just need a feeling.
            </p>
          </div>

          <div className="pt-6 border-t border-[#F5F0E6]/12 grid grid-cols-3 gap-4 max-w-lg font-mono-spec text-[10px] uppercase tracking-[0.14em] text-[#8A8478]">
            <div>
              <span className="block text-[#F5F0E6] text-xs font-bold mb-0.5">CURATED</span>
              Mood Discovery
            </div>
            <div>
              <span className="block text-[#F5F0E6] text-xs font-bold mb-0.5">SYNCED</span>
              Live Lyrics
            </div>
            <div>
              <span className="block text-[#F5F0E6] text-xs font-bold mb-0.5">PRIVATE</span>
              Your Sound Vault
            </div>
          </div>
        </motion.div>

        {/* Right Sign-In Column */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.08 }}
          className="lg:col-span-5 bg-[#151411] border border-[#F5F0E6]/18 p-7 sm:p-9 space-y-6"
        >
          <div className="space-y-1.5 border-b border-[#F5F0E6]/10 pb-5">
            <p className="font-mono-spec text-[10px] uppercase tracking-[0.2em] text-[#E85D2A]">
              MEMBER ACCESS
            </p>
            <h2 className="font-display text-2xl font-extrabold text-[#F5F0E6] tracking-tight">
              Enter VIBE
            </h2>
            <p className="text-xs text-[#8A8478]">
              Sign in with your private listening credentials.
            </p>
          </div>

          {errorMsg && (
            <div
              className={`p-3.5 text-xs flex items-start gap-2.5 border ${
                isLockout
                  ? 'bg-[#D69E4E]/10 border-[#D69E4E]/40 text-[#D69E4E]'
                  : 'bg-[#E85D2A]/10 border-[#E85D2A]/50 text-[#F5F0E6]'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#E85D2A]" />
              <div className="flex-1 leading-relaxed">{errorMsg}</div>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 bg-[#7F917A]/15 border border-[#7F917A]/40 text-[#F5F0E6] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#7F917A]" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F5F0E6] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#E85D2A]" />
                  <span>Listener ID</span>
                </span>
                <span className="text-[10px] text-[#8A8478] uppercase font-mono-spec">Encrypted</span>
              </label>
              <input
                type="text"
                placeholder="Enter your User ID"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                className="w-full px-4 py-3 bg-[#0E0E0C] border border-[#F5F0E6]/18 text-sm text-[#F5F0E6] placeholder-[#5C5850] outline-none focus:border-[#E85D2A] transition-colors font-mono-spec"
                autoComplete="username"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F5F0E6] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#E85D2A]" />
                  <span>Passkey</span>
                </span>
                <span className="text-[10px] text-[#8A8478] uppercase font-mono-spec">SHA-256</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-4 pr-11 py-3 bg-[#0E0E0C] border border-[#F5F0E6]/18 text-sm text-[#F5F0E6] placeholder-[#5C5850] outline-none focus:border-[#E85D2A] transition-colors font-mono-spec"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3.5 text-[#8A8478] hover:text-[#F5F0E6] cursor-pointer"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 font-display font-bold text-xs uppercase tracking-[0.18em] bg-[#E85D2A] hover:bg-[#F5F0E6] text-[#0E0E0C] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'Verifying Session...' : 'Enter Frequency'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-4 border-t border-[#F5F0E6]/10 flex items-center justify-between font-mono-spec text-[10px] uppercase tracking-wider text-[#8A8478]">
            <span className="flex items-center gap-1.5 text-[#C8C0B2]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E85D2A]" />
              Isolated Account Vault
            </span>
            <span>Online-First</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
