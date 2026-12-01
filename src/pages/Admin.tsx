import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { supabase, configured } from '../lib/supabase';
import { Login } from './admin/Login';
import { ResetPassword } from './admin/ResetPassword';
import { Dash } from './admin/Dashboard';
import { Cats } from './admin/Categories';
import { Prods } from './admin/Products';
import { Addons } from './admin/Addons';
import { Orders } from './admin/Orders';
import { Team } from './admin/Team';
import { Conf } from './admin/Settings';

const NAV: [string, string][] = [['/admin', 'Painel'], ['/admin/pedidos', 'Pedidos'], ['/admin/produtos', 'Produtos'], ['/admin/categorias', 'Categorias'],
  ['/admin/adicionais', 'Adicionais'], ['/admin/equipe', 'Equipe'], ['/admin/configuracoes', 'Configurações e QR']];

// o link de recuperação de senha traz "type=recovery" na URL; guardamos isso antes de o Supabase limpá-la
const RECOVERY_AT_LOAD = typeof location !== 'undefined' && /type=recovery/.test(location.hash);

export default function Admin() {
  const [user, setUser] = useState<any>(null); const [rest, setRest] = useState<any>(null);
  const [ready, setReady] = useState(false); const [recovery, setRecovery] = useState(RECOVERY_AT_LOAD); const [msg, setMsg] = useState('');
  const say = (m: string) => { setMsg(m); if (m) window.scrollTo({ top: 0, behavior: 'smooth' }); };
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); }).catch(() => setReady(true));
    const { data: s } = supabase.auth.onAuthStateChange((event, ses) => { if (event === 'PASSWORD_RECOVERY') setRecovery(true); setUser(ses?.user ?? null); });
    return () => s.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user) { setRest(null); return; }
    (async () => {
      await supabase.rpc('accept_invites');
      const { data } = await supabase.from('restaurant_members').select('restaurants(*)').eq('user_id', user.id).limit(1).maybeSingle();
      setRest((data as any)?.restaurants ?? null);
    })();
  }, [user]);

  const base = 'min-h-screen bg-neutral-100 text-neutral-900 font-body';
  if (!configured) return <div className={base + ' p-8'}>Backend não configurado. Preencha o .env.</div>;
  if (!ready) return <div className={base + ' p-8'}>Carregando…</div>;
  if (recovery && user) return <ResetPassword className={base} done={() => setRecovery(false)} />;
  if (!user) return <Login className={base} />;
  if (!rest) return <div className={base + ' p-8'}>Seu usuário não está vinculado a nenhum restaurante. Peça um convite ao dono ou ao responsável. <button className="underline ml-2" onClick={() => supabase.auth.signOut()}>Sair</button></div>;
  return (
    <div className={base + ' md:flex'}>
      <aside className="md:w-56 bg-neutral-900 text-neutral-200 p-4 md:min-h-screen flex md:block gap-2 overflow-x-auto">
        <p className="hidden md:block font-semibold mb-6">{rest.name}</p>
        {NAV.map(([to, n]) => <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setMsg('')}
          className={({ isActive }) => `block w-full text-left px-3 py-2 text-sm whitespace-nowrap ${isActive ? 'bg-white text-neutral-900' : 'hover:bg-neutral-800'}`}>{n}</NavLink>)}
        <button className="block px-3 py-2 text-sm text-neutral-400 md:mt-8" onClick={() => supabase.auth.signOut()}>Sair</button>
      </aside>
      <main className="flex-1 p-5 md:p-8 max-w-4xl">
        {msg && <p className="mb-4 text-sm bg-white border px-3 py-2" role="status">{msg}</p>}
        <Routes>
          <Route index element={<Dash rest={rest} />} />
          <Route path="pedidos" element={<Orders rest={rest} say={say} />} />
          <Route path="categorias" element={<Cats rest={rest} say={say} />} />
          <Route path="produtos" element={<Prods rest={rest} say={say} />} />
          <Route path="adicionais" element={<Addons rest={rest} say={say} />} />
          <Route path="equipe" element={<Team rest={rest} say={say} />} />
          <Route path="configuracoes" element={<Conf rest={rest} setRest={setRest} say={say} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>);
}