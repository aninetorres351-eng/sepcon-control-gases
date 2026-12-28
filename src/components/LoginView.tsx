import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Boxes,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';

interface LoginViewProps {
  onSignInGoogle: () => Promise<void>;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  errorMessage: string | null;
}

const HERO_IMAGE_PATH = '/src/assets/images/sepcon_warehouse_hero_1798474413140.jpg';

export function LoginView({
  onSignInGoogle,
  onSignInEmail,
  errorMessage,
}: LoginViewProps) {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const busy = googleLoading || emailLoading;

  const handleGoogleClick = async () => {
    setGoogleLoading(true);
    try {
      await onSignInGoogle();
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setEmailLoading(true);
    try {
      await onSignInEmail(email.trim(), password);
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-white">
      {/* Left Visual Industrial Panel */}
      <div className="relative lg:col-span-7 min-h-[260px] lg:min-h-screen bg-[#061529] overflow-hidden flex flex-col justify-between p-8 lg:p-14">
        {!imgFailed && (
          <img
            src={HERO_IMAGE_PATH}
            alt="Almacén industrial SEPCON con botellas de gases ordenadas en racks"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#061529] via-[#0B2545]/75 to-[#061529]/60"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white text-[#0B2545] flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-white">
            SEPCON
          </span>
        </div>

        <div className="relative z-10 max-w-xl mt-10 lg:mt-0">
          <p className="text-xs font-medium tracking-wide text-sky-200 mb-3">
            Gestión de Almacenes · Logística de Gases Industriales
          </p>
          <h1 className="text-3xl lg:text-5xl font-bold text-white leading-[1.12] tracking-tight mb-5 [text-wrap:balance]">
            Control de Botellas de Gases
          </h1>
          <p className="text-sm lg:text-base text-slate-200 leading-relaxed max-w-lg mb-8">
            Trazabilidad completa de cilindros de Argón, Nitrógeno, Acetileno y Oxígeno desde su
            ingreso a Almacén Malvinas hasta su despacho a Lima y Pucallpa, con guías de remisión,
            control de permanencia y exportación Excel corporativa.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <div className="text-xl lg:text-2xl font-bold text-white tabular-nums">3 sedes</div>
              <div className="text-xs text-slate-300 mt-1">Malvinas · Lima · Pucallpa</div>
            </div>
            <div>
              <div className="text-xl lg:text-2xl font-bold text-white tabular-nums">4 gases</div>
              <div className="text-xs text-slate-300 mt-1">Ar · N₂ · C₂H₂ · O₂</div>
            </div>
            <div>
              <div className="text-xl lg:text-2xl font-bold text-white tabular-nums">Excel</div>
              <div className="text-xs text-slate-300 mt-1">Importación y color</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-8 py-10 sm:px-14 bg-white">
        <div className="max-w-sm w-full mx-auto">
          <h2 className="text-2xl font-bold text-[#0B2545] tracking-tight mb-1.5">
            Ingreso al Sistema
          </h2>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            Accede con tu cuenta de Google o con el usuario y contraseña asignados por el
            administrador.
          </p>

          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              {errorMessage}
            </div>
          )}

          {/* Primary Google Sign-In */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogleClick()}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#13315C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2545] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {googleLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Conectando...
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#ffffff"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                Continuar con Google
                <ArrowRight className="w-4 h-4 ml-auto" />
              </>
            )}
          </button>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wide whitespace-nowrap">
              o ingresa con tu cuenta
            </span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Usuario / Correo electrónico
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={busy}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@sepcon.net"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15 focus:border-[#0B2545] disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  disabled={busy}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15 focus:border-[#0B2545] disabled:bg-slate-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 border border-slate-300 text-[#0B2545] text-sm font-bold hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2545] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {emailLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Validando acceso...
                </>
              ) : (
                'Iniciar sesión'
              )}
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-slate-100 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[#0B2545] shrink-0 mt-0.5" />
            <p className="text-xs text-slate-500 leading-relaxed">
              Los registros quedan almacenados de forma persistente y protegidos mediante
              autenticación verificada en Firebase.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
