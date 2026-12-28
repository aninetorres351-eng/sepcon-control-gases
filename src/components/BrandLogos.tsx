import { useEffect, useState } from 'react';

export const SEPCON_LOGO_STORAGE_KEY = 'sepcon_custom_logo_sepcon';
export const PLUSPETROL_LOGO_STORAGE_KEY = 'sepcon_custom_logo_pluspetrol';
const LOGO_UPDATE_EVENT = 'sepcon-brand-logos-updated';

function readLogo(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveLogoImage(key: string, dataUrl: string): void {
  try {
    window.localStorage.setItem(key, dataUrl);
  } catch {
    // ignore quota issues
  }
  window.dispatchEvent(new Event(LOGO_UPDATE_EVENT));
}

export function clearLogoImage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(LOGO_UPDATE_EVENT));
}

export function useBrandLogos() {
  const [sepconLogo, setSepconLogo] = useState<string | null>(() =>
    readLogo(SEPCON_LOGO_STORAGE_KEY),
  );
  const [pluspetrolLogo, setPluspetrolLogo] = useState<string | null>(() =>
    readLogo(PLUSPETROL_LOGO_STORAGE_KEY),
  );

  useEffect(() => {
    const sync = () => {
      setSepconLogo(readLogo(SEPCON_LOGO_STORAGE_KEY));
      setPluspetrolLogo(readLogo(PLUSPETROL_LOGO_STORAGE_KEY));
    };
    window.addEventListener(LOGO_UPDATE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(LOGO_UPDATE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return { sepconLogo, pluspetrolLogo };
}

interface LogoMarkProps {
  src: string | null;
  className?: string;
}

export function SepconLogoMark({ src, className = 'h-10 sm:h-12 w-auto' }: LogoMarkProps) {
  if (src) {
    return (
      <img
        src={src}
        alt="Logo Sepcon"
        className={`${className} max-w-[160px] object-contain object-center select-none`}
      />
    );
  }
  return (
    <div
      className={`${className} inline-flex items-center justify-center`}
      aria-label="Sepcon"
    >
      <div className="bg-[#0B3B8C] px-3.5 py-2 flex items-center justify-center rounded-[2px]">
        <span className="font-display text-white font-extrabold italic tracking-wide text-sm sm:text-base leading-none whitespace-nowrap">
          SEPCON
        </span>
      </div>
    </div>
  );
}

export function PluspetrolLogoMark({ src, className = 'h-10 sm:h-12 w-auto' }: LogoMarkProps) {
  if (src) {
    return (
      <img
        src={src}
        alt="Logo Pluspetrol"
        className={`${className} max-w-[170px] object-contain object-center select-none`}
      />
    );
  }
  return (
    <div
      className={`${className} inline-flex items-center justify-center gap-1.5`}
      aria-label="Pluspetrol"
    >
      <svg viewBox="0 0 28 28" className="h-7 w-7 sm:h-8 sm:w-8 shrink-0" aria-hidden="true">
        <rect x="10" y="2" width="8" height="24" rx="1.5" fill="#0284C7" />
        <rect x="2" y="10" width="24" height="8" rx="1.5" fill="#0369A1" />
        <rect x="10" y="10" width="8" height="8" fill="#38BDF8" />
      </svg>
      <span className="font-display text-[#0369A1] font-bold text-base sm:text-lg tracking-tight leading-none whitespace-nowrap">
        pluspetrol
      </span>
    </div>
  );
}
