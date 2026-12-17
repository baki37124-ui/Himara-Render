import { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { getHimaraDictionary } from '../i18n';

interface OfflineBannerProps {
  language?: string;
}

export function OfflineBanner({ language }: OfflineBannerProps) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showRestored, setShowRestored] = useState(false);
  const wasOfflineRef = useRef(false);
  const dict = getHimaraDictionary(language);

  useEffect(() => {
    const onOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
      setShowRestored(false);
    };
    const onOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setShowRestored(true);
        window.setTimeout(() => setShowRestored(false), 3500);
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (isOnline && !showRestored) return null;

  return (
    <div
      role="status"
      className={`fixed bottom-16 lg:bottom-4 left-4 z-40 rounded-full px-4 py-2 text-xs font-bold shadow-lg flex items-center gap-2 border ${
        !isOnline
          ? 'bg-[#2B160C] text-[#FDE68A] border-[#D4A537]'
          : 'bg-[#113B2B] text-white border-emerald-400'
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-3.5 h-3.5 text-[#D4A537]" />
          <span>{dict.banners.offline}</span>
        </>
      ) : (
        <>
          <Wifi className="w-3.5 h-3.5 text-emerald-300" />
          <span>{dict.banners.backOnline}</span>
        </>
      )}
    </div>
  );
}
