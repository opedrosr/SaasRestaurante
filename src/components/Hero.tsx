import { useEffect, useState } from 'react';

interface Props {
  name: string;
  art?: string | null;      // arte pronta com nome + hambúrguer (ex.: /hero-stack-burger.webp)
  image?: string;           // sem arte: foto/recorte do produto em destaque
  tagline?: string;
  description?: string;
  status?: { open: boolean; label: string } | null;
  onOpen?: () => void;
}

const CSS = `
.hx{position:relative;overflow:hidden;padding:8px 0 24px}
.hx-stage{position:relative;max-width:1024px;margin:0 auto}
.hx-word{position:relative;z-index:0;display:block;margin:0;padding:0 4vw;font-family:"Montserrat","Arial Black",Impact,sans-serif;font-weight:900;color:#fff;letter-spacing:-.02em;line-height:.82;text-transform:uppercase;font-size:var(--fs-m)}
.hx-w1{text-align:left}.hx-w2{text-align:right}
.hx-img{position:relative;z-index:10;display:block;width:118%;max-width:none;margin:-8vw 0 -8vw -9%;padding:0;border:0;background:none;cursor:pointer}
.hx-img img{display:block;width:100%;height:auto;object-fit:contain;filter:drop-shadow(0 26px 30px rgba(0,10,80,.55))}
@media (min-width:768px){
  .hx-stage{aspect-ratio:2/1}
  .hx-word{position:absolute;z-index:20;padding:0;font-size:var(--fs-d)}
  .hx-w1{left:1%;top:24%}.hx-w2{right:0;top:54%}
  .hx-img{position:absolute;left:28%;top:6%;width:44%;margin:0}
}`;

export default function Hero({ name, art, image, tagline, description, status, onOpen }: Props) {
  const [artOk, setArtOk] = useState(true);
  const [bg, setBg] = useState('#0022D7');
  const [mobileArt, setMobileArt] = useState<string | null>(null);
  const useArt = Boolean(art) && artOk;

  useEffect(() => { setArtOk(true); }, [art]);

  // cor de fundo = cor do canto da arte, para a imagem emendar sem faixa visível
  useEffect(() => {
    if (!art) return;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 1;
        const ctx = c.getContext('2d'); if (!ctx) return;
        ctx.drawImage(im, 4, 4, 1, 1, 0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        setBg(`rgb(${r},${g},${b})`);
      } catch { /* sem CORS: mantém o azul padrão */ }
    };
    im.src = art;
  }, [art]);

  // versão vertical opcional: mesmo nome + "-mobile" (só para arquivos da pasta /public)
  useEffect(() => {
    setMobileArt(null);
    if (!art || !art.startsWith('/')) return;
    const m = art.replace(/(\.\w+)$/, '-mobile$1');
    const im = new Image(); im.onload = () => setMobileArt(m); im.src = m;
  }, [art]);

  // fonte do layout sem arte
  useEffect(() => {
    if (useArt || document.getElementById('hero-font')) return;
    const l = document.createElement('link');
    l.id = 'hero-font'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@900&display=swap';
    document.head.appendChild(l);
  }, [useArt]);

  const meta = (
    <div className="px-5 pt-3 text-center">
      {tagline && <p className="font-script text-3xl text-white">{tagline}</p>}
      {description && <p className="mx-auto mt-2 max-w-md text-sm text-white/70">{description}</p>}
      {status && <p className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${status.open ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>{status.label}</p>}
    </div>
  );

  if (useArt) {
    return (
      <section style={{ background: bg }} className="pb-5 pt-2">
        <h1 className="sr-only">{name}</h1>
        <button onClick={onOpen} aria-label={`Ver ${name}`} className="mx-auto block w-full max-w-[1400px]">
          <picture>
            {mobileArt && <source media="(max-width: 767px)" srcSet={mobileArt} />}
            <img src={art!} alt="" onError={() => setArtOk(false)} className="block h-auto w-full" />
          </picture>
        </button>
        {meta}
      </section>
    );
  }

  // sem arte: nome em letras grandes + foto do produto
  const [w1, ...rest] = name.trim().split(/\s+/); const w2 = rest.join(' ');
  const L = Math.max(w1.length, w2.length, 4);
  const vars = {
    '--fs-m': `${(94 / (L * 0.8)).toFixed(2)}vw`,
    '--fs-d': `min(${(44 / (L * 0.78)).toFixed(2)}vw, ${Math.round((1024 * 0.44) / (L * 0.78))}px)`,
  } as React.CSSProperties;
  return (
    <section className="hx">
      <style>{CSS}</style>
      <h1 className="sr-only">{name}</h1>
      <div className="hx-stage" style={vars}>
        <div className="hx-word hx-w1" aria-hidden>{w1}</div>
        {image && <button className="hx-img" onClick={onOpen} aria-label={`Ver ${name}`}><img src={image} alt="" /></button>}
        {w2 && <div className="hx-word hx-w2" aria-hidden>{w2}</div>}
      </div>
      {meta}
    </section>
  );
}