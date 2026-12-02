import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { openStatus, DAY_NAMES } from '../lib/hours';
import { brandVars } from '../lib/color';
import { supabase, configured, brl } from '../lib/supabase';
import { photoOf, has3d } from '../lib/product';
import ProductSheet from '../components/ProductSheet';
import Hero from '../components/Hero';

const Chevron = ({ dir }: { dir: 'l' | 'r' }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

// grão fino (ruído) para dar textura ao fundo preto da foto
const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

function Card({ p, art, onOpen, onPrev, onNext }: { p: any; art?: string | null; onOpen: (p: any) => void; onPrev: () => void; onNext: () => void }) {
  const stop = (fn: () => void) => (e: React.SyntheticEvent) => { e.stopPropagation(); fn(); };
  const nav = 'grid h-8 w-8 shrink-0 place-items-center rounded-full transition active:scale-90 hover:bg-white/15';
  const ar = has3d(p);
  return (
    <div role="button" tabIndex={0} onClick={() => onOpen(p)} onKeyDown={e => { if (e.key === 'Enter') onOpen(p); }}
      className="glass relative flex aspect-[3/4.6] w-[70%] shrink-0 cursor-pointer snap-center flex-col rounded-[36px] p-4 text-left transition active:scale-[.985] sm:w-[46%] md:w-[31%]">
      {/* topo: seta, botão central, seta (ocupa a própria linha, nunca sobrepõe a foto) */}
      <div className="flex shrink-0 items-center justify-between gap-1.5">
        <button type="button" aria-label="Anterior" className={nav} onClick={stop(onPrev)}><Chevron dir="l" /></button>
        <span className="glass-chip flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full px-2 py-2 text-center font-display text-[clamp(11px,3.3vw,15px)] font-bold uppercase leading-none tracking-wide">
          {ar ? 'Ver em tamanho real' : 'Em breve'}
        </span>
        <button type="button" aria-label="Próximo" className={nav} onClick={stop(onNext)}><Chevron dir="r" /></button>
      </div>

      {/* foto: ocupa o espaço do meio e vaza só para os lados */}
      <div className="pointer-events-none relative -mx-2.5 my-3 min-h-0 flex-1">
        {art ? (
          <div className="absolute inset-0 overflow-hidden rounded-2xl" style={{ background: 'linear-gradient(180deg,#0d0d11,#020203)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08), inset 0 -34px 40px -24px rgba(0,0,0,.85)' }}>
            {/* luz quente atrás do hambúrguer */}
            <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 72% 56% at 50% 46%, rgba(255,140,30,.36), rgba(255,100,10,.10) 46%, transparent 74%)' }} />
            {/* luz suave vinda de cima */}
            <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.09), transparent 38%)' }} />
            {/* vinheta nos cantos */}
            <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 50%, rgba(0,0,0,.72) 100%)' }} />
            {/* chão: sombra de contato + fio de luz */}
            <div className="absolute bottom-[14%] left-1/2 h-5 w-[62%] -translate-x-1/2 rounded-[50%] bg-black blur-md" />
            <div className="absolute bottom-[12%] left-1/2 h-px w-[72%] -translate-x-1/2 bg-gradient-to-r from-transparent via-orange-400/40 to-transparent" />
            {/* grão */}
            <div className="absolute inset-0 opacity-[.09] mix-blend-overlay" style={{ backgroundImage: NOISE }} />
            <img loading="lazy" src={art} alt={p.name} className="absolute left-1/2 top-[46%] w-[94%] max-w-none -translate-x-1/2 -translate-y-1/2"
              style={{ filter: 'drop-shadow(0 18px 14px rgba(0,0,0,.75)) drop-shadow(0 0 24px rgba(255,140,30,.18))' }} />
          </div>
        ) : (
          <img loading="lazy" src={photoOf(p)} alt={p.name} className="absolute inset-0 h-full w-full rounded-2xl object-contain drop-shadow-[0_22px_22px_rgba(0,10,70,.45)]" />
        )}
      </div>

      {/* base: nome, descrição, preço e ícone AR */}
      <div className="shrink-0">
        <h3 className="truncate font-display text-2xl font-extrabold uppercase leading-none tracking-tight sm:text-3xl">{p.name}</h3>
        {p.description && <p className="mt-1 truncate text-sm text-white/75">{p.description}</p>}
        <b className="mt-2 block text-lg sm:text-xl">{brl(p.price_cents)}</b>
      </div>
    </div>
  );
}

function Row({ items, art, onOpen }: { items: any[]; art?: string | null; onOpen: (p: any) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.7, behavior: 'smooth' });
  return (
    <div ref={ref} className="-mx-5 flex snap-x snap-mandatory gap-8 overflow-x-auto scroll-smooth px-8 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:-mx-8">
      {items.map(p => <Card key={p.id} p={p} art={art} onOpen={onOpen} onPrev={() => go(-1)} onNext={() => go(1)} />)}
    </div>
  );
}

export default function Menu({ slug: slugProp }: { slug?: string }) {
  const params = useParams(); const slug = slugProp ?? params.slug;
  const [sp, setSp] = useSearchParams(); const nav = useNavigate(); const pushed = useRef(false);
  const [data, setData] = useState<any>(null); const [err, setErr] = useState('');
  const [cat, setCat] = useState('all'); const [q, setQ] = useState(''); const [more, setMore] = useState(false);

  useEffect(() => {
    if (!configured) { setErr('Backend não configurado. Preencha o .env (veja .env.example).'); return; }
    (async () => {
      const { data: r, error } = await supabase.from('restaurants').select('*').eq('slug', String(slug).toLowerCase()).maybeSingle();
      if (error || !r) { setErr('Restaurante não encontrado.'); return; }
      const [c, p] = await Promise.all([
        supabase.from('categories').select('*').eq('restaurant_id', r.id).eq('is_active', true).order('sort_order'),
        supabase.from('products').select('*, product_photos(*), product_dimensions(*), product_models(*)').eq('restaurant_id', r.id).eq('is_published', true).order('sort_order')]);
      const failed = c.error || p.error;
      if (failed) { console.error(failed); setErr('Erro ao carregar os hambúrgueres: ' + failed.message); return; }
      setData({ r, cats: c.data || [], prods: p.data || [] });
      supabase.rpc('track_event', { p_restaurant: r.id, p_product: null, p_event: 'menu_view' });
    })().catch(() => setErr('Não foi possível carregar os hambúrgueres. Verifique sua conexão e tente novamente.'));
  }, [slug]);

  // o produto aberto vem da URL (?p=...): o botão Voltar do celular fecha o produto
  const sel = data?.prods.find((x: any) => x.id === sp.get('p')) ?? null;
  const openProduct = (p: any | null) => {
    if (p) { pushed.current = true; setSp({ p: p.id }); }
    else if (pushed.current) { pushed.current = false; nav(-1); }
    else setSp({}, { replace: true });
  };

  if (err) return <p className="p-8">{err}</p>;
  if (!data) return <div className="space-y-4 p-6">{[1, 2, 3].map(i => <div key={i} className="h-28 animate-pulse rounded-3xl bg-white/10" />)}</div>;
  const { r, cats, prods } = data;
  const status = openStatus(r.opening_hours);
  // arte da hero: a enviada em Configurações; para o Stack Burger, o arquivo da pasta /public
  const heroArt = r.hero_url || (r.slug === 'stack-burger' ? '/hero-stack-burger.webp' : null);
  const primary = r.brand_colors?.primary; const brandPrimary = primary && String(primary).toLowerCase() !== '#f5821f' ? primary : undefined;
  const featured = prods.find((p: any) => p.is_featured) || prods[0];
  const term = q.trim().toLowerCase();
  const list = prods.filter((p: any) => (cat === 'all' || p.category_id === cat) && (!term || `${p.name} ${p.description || ''}`.toLowerCase().includes(term)));
  const rows: any[][] = []; for (let i = 0; i < list.length; i += 6) rows.push(list.slice(i, i + 6));
  const shown = more || term ? rows : rows.slice(0, 1);
  // CTA suave: abre o WhatsApp da hamburgueria com uma mensagem pronta (sem carrinho)
  const orderUrl = (name?: string): string | null => {
    const num = String(r.whatsapp || '').replace(/\D/g, '');
    if (!num) return null;
    const text = name ? `Oi! Vi o ${name} em realidade aumentada e fiquei com vontade. Quero pedir!` : 'Oi! Vi os hambúrgueres em realidade aumentada e quero fazer um pedido.';
    return `https://wa.me/${num.length <= 11 ? '55' + num : num}?text=${encodeURIComponent(text)}`;
  };
  // ignora acento, pontuação e maiúsculas ao comparar com o slogan antigo ("Empilhado com intenção.")
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/gi, '').trim().toLowerCase();
  // hambúrguer recortado (sem fundo) do bloco final: arquivo da pasta /public, só para o Stack Burger
  const sideArt = r.slug === 'stack-burger' ? '/burger-cheddar.webp' : null;
  const heroTagline = r.tagline && norm(r.tagline) !== 'empilhado com intencao' ? r.tagline : 'Camadas de sabor';

  return (
    <main className="pb-28" style={brandVars(brandPrimary)}>
      <section className="relative overflow-hidden px-4 pt-4">
        <nav className="glass relative mx-auto flex max-w-5xl items-center justify-between rounded-full px-5 py-3">
          <span className="flex items-center gap-2">{r.logo_url && <img src={r.logo_url} alt="" className="h-7 w-7 rounded-full object-cover" />}<b className="tracking-tight">{r.name}</b></span>
          <div className="flex items-center gap-4 text-sm font-medium">
            <a href="#menu">Hambúrgueres</a><a href="#info">Contato</a>
          </div>
        </nav>
      </section>

      {featured && (
        <Hero name={r.name} art={heroArt} image={photoOf(featured)} tagline={heroTagline} description={r.description} status={status} onOpen={() => openProduct(featured)} />
      )}

      <div className="checker mt-4" aria-hidden />

      <section id="menu" className="glass mx-auto mt-2 max-w-5xl rounded-[36px] p-5 md:p-8">
        <div>
          <h2 className="font-display text-5xl font-extrabold uppercase tracking-tight">Hambúrgueres</h2>
          <p className="font-script text-xl text-brand">veja em tamanho real</p>
        </div>
        <input className="field-glass mt-5" placeholder="Buscar hambúrguer" value={q} onChange={e => { setQ(e.target.value); setMore(false); }} />
        <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {[{ id: 'all', name: 'Todos' }, ...cats].map((c: any) => (
            <button key={c.id} onClick={() => { setCat(c.id); setMore(false); }}
              className={`shrink-0 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold transition active:scale-95 ${cat === c.id ? 'glass-chip-on' : 'glass-chip'}`}>
              {c.name}
            </button>
          ))}
        </div>
        <div className="mt-5 space-y-4">
          {shown.map((row, i) => <Row key={i} items={row} art={sideArt} onOpen={openProduct} />)}
          {list.length === 0 && <p className="py-8 text-white/60">Nenhum hambúrguer encontrado.</p>}
        </div>
        {!more && !term && rows.length > 1 && <button className="btn mx-auto mt-6 flex" onClick={() => setMore(true)}>Ver mais</button>}
      </section>

      {/* bloco final único: card branco de destaque + chamada para a experiência em AR */}
      {featured && (
        <section className="relative mx-auto mt-6 max-w-5xl overflow-hidden rounded-[32px] bg-paper text-navy">
          <div className="checker absolute inset-x-0 top-0" aria-hidden />
          {/* celular: texto à esquerda e foto na coluna da direita (cada um no seu espaço, sem sobrepor). desktop: foto solta à direita */}
          <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-stretch gap-3 pb-6 pl-6 pt-12 md:block md:p-10 md:pt-14">
            <div className="min-w-0">
              <span className="inline-block max-w-full truncate rounded-full bg-cobalt/10 px-3 py-1 text-xs font-bold text-cobalt">
                Destaque · {featured.name}
              </span>
              <h3 className="mt-3 font-display text-4xl font-extrabold uppercase leading-[.9] tracking-tight md:max-w-[62%] md:text-7xl">
                Coloca ele <span className="text-cobalt">na mesa!</span>
              </h3>
              <p className="mt-3 text-sm text-navy/70 md:max-w-md">
                Veja seu hambúrguer em tamanho real usando a câmera do celular. Explore cada detalhe antes mesmo da primeira mordida.
              </p>
              <div className="relative z-10 mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 md:mt-6">
                <b className="font-display text-4xl text-cobalt">{brl(featured.price_cents)}</b>
                <button className="btn" onClick={() => openProduct(featured)}>Experimentar agora</button>
              </div>
              <p className="mt-3 text-xs text-navy/60">Uma experiência com realidade aumentada</p>
            </div>
            <div className="relative md:static" aria-hidden>
              {sideArt ? (
                /* só a lateral esquerda do hambúrguer aparece, colada na borda direita do card (o resto fica cortado pela borda) */
                <img src={sideArt} alt="" style={{ filter: 'drop-shadow(-2px 3px 3px rgba(7,24,95,.20)) drop-shadow(-9px 14px 14px rgba(7,24,95,.20))' }}
                  className="pointer-events-none absolute left-0 top-1/2 w-[21rem] max-w-none -translate-y-1/2 -rotate-[4deg] select-none md:left-auto md:-right-[16rem] md:w-[28rem] lg:-right-[22rem] lg:w-[38rem]" />
              ) : (
                <img src={photoOf(featured)} alt="" className="pointer-events-none absolute -bottom-12 left-0 h-44 w-44 max-w-none rounded-full object-cover shadow-2xl md:-bottom-8 md:-right-10 md:left-auto md:h-80 md:w-80" />
              )}
            </div>
          </div>
        </section>
      )}

      <footer id="info" className="mx-auto mt-8 max-w-5xl px-5 text-sm text-white/70">
        <p className="font-bold text-white">{r.name}</p>
        {r.address && <p>{r.address}</p>}
        {r.opening_hours?.text && <p>{r.opening_hours.text}</p>}
        {r.opening_hours?.week?.length === 7 && <ul className="mt-1 text-xs">{r.opening_hours.week.map((d: any, i: number) => <li key={i}>{DAY_NAMES[i]}: {d.closed || !d.open ? 'Fechado' : `${d.open} às ${d.close}`}</li>)}</ul>}
        {r.instagram && <a className="underline" target="_blank" rel="noreferrer" href={`https://instagram.com/${String(r.instagram).replace('@', '')}`}>Instagram</a>}
      </footer>

      {sel && <ProductSheet key={sel.id} p={sel} orderUrl={orderUrl(sel.name)} onClose={() => openProduct(null)} track={e => supabase.rpc('track_event', { p_restaurant: r.id, p_product: sel.id, p_event: e })} />}
    </main>
  );
}