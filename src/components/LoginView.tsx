import { useState } from 'react';
import { ShieldCheck, ArrowRight, Loader2, Boxes } from 'lucide-react';

interface LoginViewProps {
  onSignIn: () => Promise<void>;
  errorMessage: string | null;
}

const HERO_IMAGE_PATH = '/src/assets/images/sepcon_warehouse_hero_1798474413140.jpg';

export function LoginView({ onSignIn, errorMessage }: LoginViewProps) {
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-white">
      {/* Left Visual Industrial Panel */}
      <div className="relative lg:col-span-7 min-h-[280px] lg:min-h-screen bg-[#061529] overflow-hidden flex flex-col justify-between p-8 lg:p-14">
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

        <div className="relative z-10 max-w-xl mt-12 lg:mt-0">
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
      <div className="lg:col-span-5 flex flex-col justify-center px-8 py-12 sm:px-14 bg-white">
        <div className="max-w-sm w-full mx-auto">
          <h2 className="text-2xl font-bold text-[#0B2545] tracking-tight mb-2">
            Ingreso al Sistema
          </h2>
          <p className="text-sm text-slate-600 mb-8 leading-relaxed">
            Accede con tu cuenta Google corporativa para consultar stock, registrar ingresos y
            gestionar despachos en tiempo real.
          </p>

          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleClick()}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 rounded-lg bg-[#0B2545] text-white text-sm font-semibold hover:bg-[#13315C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B2545] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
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

          <div className="mt-8 pt-6 border-t border-slate-100 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[#0B2545] shrink-0 mt-0.5" />
            <p className="text-xs text-slate-500 leading-relaxed">
              Los registros quedan almacenados de forma persistente y protegidos mediante
              autenticación verificada en la nube.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
