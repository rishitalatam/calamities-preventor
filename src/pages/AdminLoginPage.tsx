import {useEffect, useState, type FormEvent} from 'react';
import {ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldAlert, ShieldCheck} from 'lucide-react';
import {useAuth} from '../context/AuthContext';

interface AdminLoginPageProps {
  onSwitchToCitizen: () => void;
  onSuccess: () => void;
  returnLabel?: string;
}

export function AdminLoginPage({
  onSwitchToCitizen,
  onSuccess,
  returnLabel = 'Citizen User Portal',
}: AdminLoginPageProps) {
  const {status, refreshStatus, setupAdmin, loginAdmin} = useAuth();

  const [name, setName] = useState('Municipal Coordinator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const isFirstRunSetup = status.loaded && status.adminSetupNeeded && !status.adminUsesEnvPasscode;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (isFirstRunSetup) {
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please re-enter the administrator password.');
        return;
      }
      setIsSubmitting(true);
      const res = await setupAdmin(name, email, password);
      setIsSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'Unable to complete administrator setup.');
        return;
      }
      onSuccess();
      return;
    }

    setIsSubmitting(true);
    const res = await loginAdmin(email, password);
    setIsSubmitting(false);
    if (!res.ok) {
      if (res.code === 'SETUP_NEEDED') {
        await refreshStatus();
      }
      setError(res.error || 'Invalid administrator credentials.');
      return;
    }
    onSuccess();
  };

  return (
    <div className="min-h-screen bg-[#0c1322] text-[#e6ecf5] flex flex-col lg:flex-row">
      {/* Left Operations Identity Panel */}
      <div className="relative overflow-hidden lg:w-[46%] bg-gradient-to-br from-[#131d31] via-[#1d2c4a] to-[#283e66] border-b lg:border-b-0 lg:border-r border-white/10 p-8 sm:p-12 lg:p-16 flex flex-col justify-between gap-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 ecoshield-header-mesh" />
        <div className="relative z-10 flex items-center gap-2.5">
          <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-[#6366f1] to-[#3730a3] text-white shrink-0 shadow-lg">
            <ShieldCheck className="w-5 h-5" strokeWidth={2} />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-white">
            EcoShield
          </span>
        </div>

        <div className="relative z-10 space-y-4 max-w-md">
          <div className="rounded-2xl bg-white/10 border border-white/18 backdrop-blur-sm p-5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
            <p className="text-xs font-semibold text-[#c7d2fe] inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              Administrator Operations Portal
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Manage cleanups, priorities &amp; verification
            </h1>
          </div>
          <p className="text-sm text-[#cbd6ea] leading-relaxed">
            Authorized coordinators use this dedicated portal to update report statuses, assign
            ward drainage crews, approve citizen rewards, and export operational records.
          </p>
        </div>

        <div className="relative z-10 text-xs text-[#a5b4cf] flex items-center justify-between gap-4 pt-6 border-t border-white/12">
          <span>Restricted Admin Access</span>
          <button
            type="button"
            onClick={onSwitchToCitizen}
            className="inline-flex items-center gap-1.5 font-semibold text-[#6ee7b7] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {returnLabel}
          </button>
        </div>
      </div>

      {/* Right Admin Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md ecoshield-glass-modal text-[#10231c] rounded-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-[#e9eef8] via-[#f2f5fb] to-[#f9fafd] border-b border-[#cbd6ea] px-7 py-5 sm:px-8">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-9 h-9 rounded-lg bg-[#263552] text-[#a5b4fc] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </span>
              <h2 className="font-display text-2xl font-bold text-[#1e2d4d]">
                {isFirstRunSetup ? 'Set Up Admin Access' : 'Administrator Sign In'}
              </h2>
            </div>
            <p className="text-sm text-[#4c5b7a] leading-relaxed">
              {isFirstRunSetup
                ? 'No server admin passcode is set yet. Create your administrator password once to unlock the Admin Dashboard.'
                : status.adminUsesEnvPasscode
                  ? 'Enter your administrator email and the configured server passcode.'
                  : 'Sign in with your administrator email and password.'}
            </p>
          </div>
          <div className="p-7 sm:p-8 space-y-6">

          {error && (
            <div className="p-3.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isFirstRunSetup && (
              <div>
                <label htmlFor="admin-name" className="block text-xs font-medium text-[#425a51] mb-1.5">
                  Coordinator name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Administrator email
              </label>
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@city.gov"
                required
                autoComplete="email"
                className="w-full px-3.5 py-2.5 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-[#425a51] mb-1.5">
                {status.adminUsesEnvPasscode ? 'Server admin passcode' : 'Administrator password'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isFirstRunSetup ? 'Choose at least 6 characters' : 'Enter password'}
                  required
                  autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#647a71] hover:text-[#10231c]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {status.adminUsesEnvPasscode && !isFirstRunSetup && (
              <div className="ecoshield-glass-soft border rounded-lg p-3 text-xs text-[#155d45] leading-relaxed">
                This app detects a server <code className="font-mono font-semibold">ECOSHIELD_ADMIN_PASSCODE</code>{' '}
                from your environment. Enter that exact value to sign in, or open{' '}
                <strong className="font-semibold">Settings &gt; Secrets</strong> in AI Studio to
                update it.
              </div>
            )}

            {isFirstRunSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-medium text-[#425a51] mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="admin-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || !status.loaded}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0a3326] hover:bg-[#0f4735] disabled:bg-[#8fa69d] rounded-lg transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isFirstRunSetup ? 'Setting up...' : 'Verifying...'}
                </>
              ) : isFirstRunSetup ? (
                'Save Password & Open Admin Portal'
              ) : (
                'Sign In to Admin Dashboard'
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-[#eef3f0] flex items-center justify-between text-xs text-[#647a71]">
            <span>General citizen account?</span>
            <button
              type="button"
              onClick={onSwitchToCitizen}
              className="font-semibold text-[#059669] hover:underline"
            >
              Back to {returnLabel}
            </button>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
