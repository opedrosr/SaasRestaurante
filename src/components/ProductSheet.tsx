import { useState, useEffect, lazy, Suspense } from 'react';
import { brl, pub } from '../lib/supabase';
import { photosOf } from '../lib/product';
const Viewer = lazy(() => import('./ProductModelViewer'));

// grão fino (ruído) para dar textura ao fundo preto da foto
const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export default function ProductSheet({ p, art, onClose, track }: { p: any; art?: string | null; orderUrl?: string | null; onClose: () => void; track: (e: string) => void }) {
  // link vindo do QR Code (?ar=1): já abre direto no 3D, pronto para "Ver na minha mesa"
  const [show3d, setShow3d] = useState(() => { try { return new URLSearchParams(location.search).get('ar') === '1'; } catch { return false; } });
  const [idx, setIdx] = useState(0); const [copied, setCopied] = useState(false);
  const model = (p.product_models || []).find((m: any) => m.is_active && m.status === 'valid' && m.glb_path);
  const food = (p.product_dimensions || []).find((d: any) => d.kind === 'food');
  const pics = photosOf(p); const img = pics[idx] || pics[0];
  const can3d = Boolean(model && food);
  const round = 'grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-lg';

  const toggle3d = () => { setShow3d(s => !s); if (!show3d) track('model_view'); };
  useEffect(() => { if (show3d && can3d) track('model_view'); }, []); // abriu pelo QR: conta como visualização do 3D

  const share = async () => {
    const u = new URL(location.href); u.searchParams.set('p', p.id);
    try {
      if (navigator.share) await navigator.share({ title: p.name, url: u.toString() });
      else { await navigator.clipboard.writeText(u.toString()); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* cancelado */ } };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto text-white" onClick={onClose}>
      <div className="fixed inset-0" style={{ background: 'linear-gradient(160deg,#0B35D6,#07185F)' }} aria-hidden />
      <div className="relative grid min-h-full place-items-center px-3 py-6">
        <div className="rise relative w-full max-w-[430px] overflow-hidden rounded-[40px] border border-white/15 bg-navy/95 shadow-2xl" onClick={e => e.stopPropagation()}>
          <div className="relative">
            {show3d && can3d ? (
              <div className="px-3 pt-16">
                <Suspense fallback={<div className="aspect-square animate-pulse rounded-3xl bg-white/10" />}>
                  <Viewer glbUrl={pub('models', model.glb_path)} usdzUrl={model.usdz_path ? pub('models', model.usdz_path) : null} posterUrl={img}
                    physicalCm={{ width: Number(food.width_cm), depth: Number(food.depth_cm), height: Number(food.height_cm) }} onARClick={() => track('ar_click')} onBack={toggle3d} />
                </Suspense>
              </div>
            ) : (
              <div className="relative aspect-[4/3] w-full">
                {art ? (
                  /* mesmo quadro preto e mesma imagem dos cards */
                  <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#0d0d11,#020203)' }}>
                    <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 72% 56% at 50% 40%, rgba(255,140,30,.36), rgba(255,100,10,.10) 46%, transparent 74%)' }} />
                    <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.09), transparent 38%)' }} />
                    <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 50%, rgba(0,0,0,.72) 100%)' }} />
                    <div className="absolute left-1/2 h-5 w-[62%] -translate-x-1/2 rounded-[50%] bg-black blur-md" style={{ bottom: '26%' }} />
                    <div className="absolute left-1/2 h-px w-[72%] -translate-x-1/2 bg-gradient-to-r from-transparent via-orange-400/40 to-transparent" style={{ bottom: '24%' }} />
                    <div className="absolute inset-0 opacity-[.09] mix-blend-overlay" style={{ backgroundImage: NOISE }} />
                    <img src={art} alt={p.name} className="absolute left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 select-none"
                      style={{ top: '40%', width: '74%', filter: 'drop-shadow(0 18px 14px rgba(0,0,0,.75)) drop-shadow(0 0 24px rgba(255,140,30,.18))' }} />
                  </div>
                ) : <img src={img} alt={p.name} className="h-full w-full object-cover" />}
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-navy to-transparent" />
                {pics.length > 1 && <>
                  <button aria-label="Foto anterior" onClick={() => setIdx((idx - 1 + pics.length) % pics.length)} className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-xl">‹</button>
                  <button aria-label="Próxima foto" onClick={() => setIdx((idx + 1) % pics.length)} className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-xl">›</button>
                  <div className="absolute inset-x-0 bottom-9 flex justify-center gap-1.5">{pics.map((_, i) => <span key={i} className={`h-1.5 rounded-full ${i === idx ? 'w-5 bg-brand' : 'w-1.5 bg-white/50'}`} />)}</div></>}
              </div>
            )}
            <button onClick={onClose} aria-label="Voltar" className={round + ' absolute left-4 top-4 bg-black/45 text-2xl'}>‹</button>
          </div>

          <div className={`relative px-4 pb-4 ${show3d && can3d ? 'mt-4' : '-mt-8'}`}>
            <div className="rounded-[26px] border border-white/10 bg-white/[.07] p-4">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-4xl font-extrabold uppercase leading-[.9] tracking-tight">{p.name}</h2>
                <b className="shrink-0 font-display text-3xl text-brand">{brl(p.price_cents)}</b>
              </div>
              <p className="mt-2 text-sm text-white/65">{p.description}</p>
              {can3d && <p className="mt-3 text-xs text-white/55">{show3d ? 'Gire com o dedo para ver o hambúrguer por todos os lados.' : 'Toque em "Ver em 3D · AR" para girar o hambúrguer e colocá-lo na sua mesa.'}</p>}
              <button type="button" className="btn-ghost mt-3" onClick={share}>{copied ? 'Link copiado!' : 'Compartilhar'}</button>
            </div>

            <div className="mt-3">
              {can3d && !show3d && <button className="btn w-full !py-4" onClick={toggle3d}>Ver em 3D · AR</button>}
              {!can3d && <button className="btn w-full !py-4" disabled>Modelo 3D em breve</button>}
              {/* só informação: não é botão nem link */}
              <p className="mt-3 text-center text-sm text-white/70">Deu vontade? Faça seu pedido.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}