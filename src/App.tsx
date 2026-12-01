import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { supabase } from './lib/supabase';
import Menu from './pages/Menu';
import Admin from './pages/Admin';

const DEFAULT_SLUG = (import.meta.env.VITE_DEFAULT_SLUG as string) || 'stack-burger';
const ROOT = (import.meta.env.VITE_ROOT_DOMAIN as string) || '';
const MAIN = String(import.meta.env.VITE_MAIN_HOSTS || 'localhost').split(',').map(s => s.trim());
const RESERVED = new Set(['www', 'app', 'admin', 'api']);

/** Na raiz: domínio principal → vitrine padrão; subdomínio ou domínio próprio → vitrine da hamburgueria do cliente. */
function Home() {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const host = location.hostname;
    if (MAIN.includes(host) || host.endsWith('.vercel.app')) { setSlug(null); return; }
    if (ROOT && host.endsWith('.' + ROOT)) {
      const sub = host.slice(0, -(ROOT.length + 1)).split('.')[0];
      setSlug(RESERVED.has(sub) ? null : sub); return;
    }
    supabase.from('restaurants').select('slug').eq('custom_domain', host).maybeSingle().then(({ data }) => setSlug(data?.slug ?? null), () => setSlug(null));
  }, []);
  if (slug === undefined) return <p className="p-8">Carregando…</p>;
  return slug ? <Menu slug={slug} /> : <Navigate to={`/restaurante/${DEFAULT_SLUG}`} replace />;
}

function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-8 text-center"><div>
      <h1 className="font-display text-6xl font-extrabold uppercase">404</h1>
      <p className="mt-2 text-white/70">Essa página não existe.</p>
      <Link to="/" className="btn mt-6 inline-flex">Ir para o início</Link>
    </div></div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/restaurante" element={<Navigate to="/" replace />} />
      <Route path="/restaurante/:slug" element={<Menu />} />
      <Route path="/admin/*" element={<Admin />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}