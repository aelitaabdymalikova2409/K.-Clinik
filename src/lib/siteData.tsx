import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { fetchDoctors, fetchServices, fetchSettings, isConfigured } from './api';
import { useAsync } from './hooks';
import type { Doctor, Service, Settings } from './types';

interface SiteData {
  services: Service[];
  doctors: Doctor[];
  settings: Settings;
  loading: boolean;
  error: unknown;
  reload: () => void;
  whatsappUrl: (text?: string) => string | null;
}

const Ctx = createContext<SiteData | null>(null);

export function SiteDataProvider({ children }: { children: ReactNode }) {
  const { data, loading, error, reload } = useAsync(async () => {
    if (!isConfigured) return { services: [], doctors: [], settings: {} as Settings };
    const [services, doctors, settings] = await Promise.all([fetchServices(), fetchDoctors(), fetchSettings()]);
    return { services, doctors, settings };
  }, []);

  const value = useMemo<SiteData>(() => {
    const settings = data?.settings ?? {};
    const wa = (settings.whatsapp || '').replace(/\D/g, '');
    return {
      services: data?.services ?? [],
      doctors: data?.doctors ?? [],
      settings,
      loading,
      error,
      reload,
      whatsappUrl: (text?: string) =>
        wa ? `https://wa.me/${wa}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null,
    };
  }, [data, loading, error, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSiteData(): SiteData {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSiteData must be used inside SiteDataProvider');
  return ctx;
}
