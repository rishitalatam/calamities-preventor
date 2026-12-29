import {useState, type FormEvent} from 'react';
import {ArrowRight, Eye, EyeOff, Leaf, Loader2, ShieldAlert, ShieldCheck} from 'lucide-react';
import {useAuth} from '../context/AuthContext';

interface CitizenLoginPageProps {
  onSwitchToAdmin: () => void;
  onSuccess: () => void;
}

export function CitizenLoginPage({onSwitchToAdmin, onSuccess}: CitizenLoginPageProps) {
  const {loginCitizen, registerCitizen} = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const res =
      mode === 'register'
        ? await registerCitizen(name, email, password)
        : await loginCitizen(email, password);

    setIsSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Unable to sign in. Please check your details.');
      return;
    }
    onSuccess();
  };

  return (
    <div className="min-h-screen ecoshield-canvas flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="relative overflow-hidden lg:w-[46%] bg-gradient-to-br from-[#072b20] via-[#0b4231] to-[#0f5e46] text-white border-b lg:border-b-0 lg:border-r border-white/10 p-8 sm:p-12 lg:p-16 flex flex-col justify-between gap-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 ecoshield-header-mesh" />
        <div className="relative z-10 flex items-center gap-2.5">
          <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-[#34d399] to-[#059669] text-[#052e20] shrink-0 shadow-lg">
            <ShieldCheck className="w-5 h-5" strokeWidth={2.2} />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-white">
            EcoShield
          </span>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <div className="rounded-2xl bg-white/10 border border-white/18 backdrop-blur-sm p-5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
            <p className="text-xs font-semibold text-[#6ee7b7]">Citizen User Portal</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Report waste, scan recyclables, protect local drains
            </h1>
          </div>
          <p className="text-sm text-[#d4ece2] leading-relaxed">
            Sign in to classify materials with live camera AI, submit geo-tagged waste reports,
            earn citizen reward points, and safely restore deleted photos from your Recycle Bin.
          </p>

          <ul className="pt-2 space-y-2 text-sm text-[#e6f5ee]">
            <li className="flex items-center gap-2">
              <Leaf className="w-4 h-4 text-[#6ee7b7] shrink-0" />
              Live AI camera &amp; desktop drop scanner
            </li>
            <li className="flex items-center gap-2">
              <Leaf className="w-4 h-4 text-[#6ee7b7] shrink-0" />
              Interactive location search &amp; Hyderabad risk map
            </li>
            <li className="flex items-center gap-2">
              <Leaf className="w-4 h-4 text-[#6ee7b7] shrink-0" />
              Stress-free Recycle Bin for deleted photos
            </li>
          </ul>
        </div>

        <div className="relative z-10 text-xs text-[#b7cfc4] flex items-center justify-between gap-4 pt-6 border-t border-white/15">
          <span>General User Access</span>
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="inline-flex items-center gap-1.5 font-semibold text-[#6ee7b7] hover:text-white transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Admin Login
          </button>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-[#dce4df] rounded-2xl overflow-hidden ecoshield-card">
          <div className="bg-gradient-to-r from-[#e7f6ee] via-[#f1faf5] to-[#f8fcfa] border-b border-[#cde7da] px-7 py-5 sm:px-8">
            <h2 className="font-display text-2xl font-bold text-[#064e3b]">
              {mode === 'login' ? 'Citizen Sign In' : 'Create Citizen Account'}
            </h2>
            <p className="text-sm text-[#3f6659] mt-1">
              {mode === 'login'
                ? 'Enter your email and password to open your citizen dashboard.'
                : 'Register a local citizen account to start reporting and earning rewards.'}
            </p>
          </div>
          <div className="p-7 sm:p-8 space-y-6">

          <div
            className="grid grid-cols-2 gap-1 p-1 ecoshield-glass-tabs rounded-xl"
            role="tablist"
            aria-label="Citizen authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'login'
                  ? 'ecoshield-glass-tab-active text-[#10231c]'
                  : 'text-[#425a51] hover:text-[#10231c]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'register'
                  ? 'ecoshield-glass-tab-active text-[#10231c]'
                  : 'text-[#425a51] hover:text-[#10231c]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-[#fef2f2] border border-[#fecaca] text-xs text-[#991b1b]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="citizen-name" className="block text-xs font-medium text-[#425a51] mb-1.5">
                  Full name
                </label>
                <input
                  id="citizen-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Ananya Rao"
                  required
                  autoComplete="name"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
                />
              </div>
            )}

            <div>
              <label htmlFor="citizen-email" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Email address
              </label>
              <input
                id="citizen-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                className="w-full px-3.5 py-2.5 text-sm border border-[#dce4df] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]/30 focus:border-[#059669]"
              />
            </div>

            <div>
              <label htmlFor="citizen-password" className="block text-xs font-medium text-[#425a51] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="citizen-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                  required
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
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

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] disabled:bg-[#8fa69d] rounded-lg transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                </>
              ) : (
                <>
                  {mode === 'login' ? 'Sign In to Citizen Portal' : 'Create Account & Continue'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-[#eef3f0] flex items-center justify-between text-xs text-[#647a71]">
            <span>Need administrative access?</span>
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="font-semibold text-[#0a3326] hover:text-[#059669] hover:underline"
            >
              Open Admin Login Page
            </button>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
