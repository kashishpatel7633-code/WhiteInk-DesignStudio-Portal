import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Lock, Mail, ArrowRight, ArrowLeft, Eye, EyeOff, CheckCircle2, AlertCircle, KeyRound } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';

type AuthMode = 'login' | 'forgot' | 'reset';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await login(email, password, () => {
        setSuccess('Login successful! Redirecting to dashboard...');
      });
    } catch (err: any) {
      setError(err.message || 'Invalid email or password. Please try again.');
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.forgotPassword(email);
      const targetEmail = email.trim().toLowerCase();
      setEmail(targetEmail);
      setSuccess(
        res.message ||
          `A 6-digit PIN code has been sent to ${targetEmail}. Please enter that PIN below to reset your password.`
      );
      setMode('reset');
    } catch (err: any) {
      setError(err.message || 'Failed to send reset code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.resetPassword({ email, otp, newPassword });
      setPassword('');
      setOtp('');
      setNewPassword('');
      setMode('login');
      setSuccess(res.message);
    } catch (err: any) {
      setError(err.message || 'Failed to reset password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#FAF7F2] flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden selection:bg-[#EAE0D0] selection:text-[#1C1917]">

      {/* Ink drop — top right */}
      <svg className="pointer-events-none absolute -top-8 -right-8 w-56 h-72 opacity-30" viewBox="0 0 100 140" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 0 C50 0 90 55 90 85 C90 108 72 125 50 125 C28 125 10 108 10 85 C10 55 50 0 50 0 Z" fill="#BA954F" />
      </svg>

      {/* Ink drop — bottom left */}
      <svg className="pointer-events-none absolute -bottom-8 -left-8 w-56 h-72 opacity-30" viewBox="0 0 100 140" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ transform: 'rotate(180deg)' }}>
        <path d="M50 0 C50 0 90 55 90 85 C90 108 72 125 50 125 C28 125 10 108 10 85 C10 55 50 0 50 0 Z" fill="#BA954F" />
      </svg>

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md text-center mb-6">
        <BrandLogo className="mx-auto h-auto w-48 max-w-full object-contain drop-shadow-2xs" />
      </div>

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md w-full">
        <div className="bg-white/95 backdrop-blur-md border border-[#EDE7DD] py-8 px-6 sm:px-10 shadow-xl rounded-2xl">
          <div className="mb-6 text-center">
            <h2 className="text-xl font-serif font-bold text-[#1C1917]">
              {mode === 'login' ? 'Welcome to White Ink' : mode === 'forgot' ? 'Reset Your Password' : 'Verify PIN & Set Password'}
            </h2>
            {mode === 'forgot' && (
              <p className="mt-1 text-xs text-[#78716C]">
                Enter your account email to receive a 6-digit PIN code.
              </p>
            )}
            {mode === 'reset' && (
              <p className="mt-1.5 text-xs text-[#57534E]">
                A 6-digit PIN code has been sent to{' '}
                <span className="font-semibold text-[#1C1917] break-all">{email}</span>.
                Enter that PIN below to change your password.
              </p>
            )}
          </div>

          {error && (
            <div className="mb-5 p-3.5 text-xs text-[#B91C1C] bg-[#FDF2F0] border border-[#F5D5D0] rounded-xl font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#B91C1C]" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-5 p-3.5 text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803D]" />
              <span>{success}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#BA954F]">
                    <Mail className="h-4 w-4 stroke-[1.75]" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#DFD5C6] text-[#1C1917] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#BA954F]/20 focus:border-[#BA954F] placeholder-[#A8A29E] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#BA954F]">
                    <Lock className="h-4 w-4 stroke-[1.75]" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-[#DFD5C6] text-[#1C1917] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#BA954F]/20 focus:border-[#BA954F] placeholder-[#A8A29E] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] p-1 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#DFD5C6] text-[#BA954F] focus:ring-[#BA954F] accent-[#BA954F]"
                  />
                  <span className="text-xs text-[#57534E]">Remember me</span>
                </label>
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-[#BA954F] hover:text-[#A17B2F] cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[#BA954F] hover:bg-[#A17B2F] transition-all duration-150 shadow-xs disabled:opacity-50 mt-4 cursor-pointer btn-hover-lift"
              >
                {isLoading ? (success ? 'Success! Redirecting...' : 'Signing in...') : 'Enter the Studio'}
                <ArrowRight className="h-4 w-4 stroke-[2]" />
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#BA954F]">
                    <Mail className="h-4 w-4 stroke-[1.75]" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#DFD5C6] text-[#1C1917] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#BA954F]/20 focus:border-[#BA954F] placeholder-[#A8A29E] transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[#BA954F] hover:bg-[#A17B2F] transition-all duration-150 shadow-xs disabled:opacity-50 cursor-pointer btn-hover-lift"
              >
                {isLoading ? 'Sending code...' : 'Send Reset Code'}
                <ArrowRight className="h-4 w-4 stroke-[2]" />
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-[#78716C] hover:text-[#1C1917] pt-1 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#BA954F]">
                    <Mail className="h-4 w-4 stroke-[1.75]" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#DFD5C6] text-[#1C1917] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#BA954F]/20 focus:border-[#BA954F] placeholder-[#A8A29E] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  6-Digit PIN Code
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#BA954F]">
                    <KeyRound className="h-4 w-4 stroke-[1.75]" />
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm tracking-widest font-mono bg-white border border-[#DFD5C6] text-[#1C1917] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#BA954F]/20 focus:border-[#BA954F] placeholder-[#A8A29E] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#BA954F]">
                    <Lock className="h-4 w-4 stroke-[1.75]" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-[#DFD5C6] text-[#1C1917] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#BA954F]/20 focus:border-[#BA954F] placeholder-[#A8A29E] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] p-1 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[#BA954F] hover:bg-[#A17B2F] transition-all duration-150 shadow-xs disabled:opacity-50 cursor-pointer btn-hover-lift"
              >
                {isLoading ? 'Resetting password...' : 'Reset Password'}
                <ArrowRight className="h-4 w-4 stroke-[2]" />
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-[#BA954F] hover:text-[#A17B2F] cursor-pointer"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="flex items-center gap-1 text-xs font-medium text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to sign in
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
