import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { detectAR } from '../lib/arSupport';
import { calibrate, type Calibration } from '../lib/scale';
import { isWebXRARSupported, prepareWebXRAR, startWebXRAR } from '../lib/webxrAR';
import { openQuickLook } from '../lib/quicklook';
import ARGuide from './ARGuide';

interface Props {
  glbUrl: string;
  usdzUrl?: string | null;
  posterUrl?: string;
  physicalCm: { width: number; depth: number; height: number };
  showAR?: boolean;
  onARClick?: () => void;
  onCalibrated?: (c: Calibration) => void;
  onError?: () => void;
  /** Se informado, mostra o link pequeno e sublinhado "Ver foto" logo abaixo do botão principal. */
  onBack?: () => void;
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Navegador embutido de apps (Instagram, Facebook...): costuma bloquear a AR. Devolve o nome do app, ou null. */
const inAppName = (): string | null => {
  const ua = navigator.userAgent;
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return 'Facebook';
  if (/Messenger/i.test(ua)) return 'Messenger';
  if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) return 'TikTok';
  if (/Snapchat/i.test(ua)) return 'Snapchat';
  if (/LinkedInApp/i.test(ua)) return 'LinkedIn';
  if (/WhatsApp/i.test(ua)) return 'WhatsApp';
  return null;
};

/** Resolve true se a página foi para segundo plano (a AR abriu) dentro de `ms`; false se nada aconteceu. */
const watchLeave = (ms = 3000) => new Promise<boolean>(resolve => {
  let left = false;
  const mark = () => { left = true; };
  const onVis = () => { if (document.visibilityState === 'hidden') mark(); };
  document.addEventListener('visibilitychange', onVis); window.addEventListener('blur', mark); window.addEventListener('pagehide', mark);
  setTimeout(() => {
    document.removeEventListener('visibilitychange', onVis); window.removeEventListener('blur', mark); window.removeEventListener('pagehide', mark);
    resolve(left);
  }, ms);
});

/** Aparelhos muito antigos não têm WebGL e não conseguem abrir o 3D. */
const hasWebGL = (): boolean => {
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')); }
  catch { return false; }
};

/** O web component só é importado quando o visualizador é montado (lazy). */
export default function ProductModelViewer({ glbUrl, usdzUrl, posterUrl, physicalCm, showAR = true, onARClick, onCalibrated, onError, onBack }: Props) {
  const ref = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [guide, setGuide] = useState(false);
  const [arFailed, setArFailed] = useState(false);
  const [noARHere, setNoARHere] = useState(false); // aparelho sem ARCore: o Android não avisa, então detectamos pela falta de reação
  const support = detectAR();

  // No computador a AR não existe: em vez do guia, mostramos um QR Code para abrir este mesmo produto no celular.
  const desktop = !/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent) && !isIOS();
  const [qr, setQr] = useState(false); const [qrImg, setQrImg] = useState<string | null>(null);
  const [qrErr, setQrErr] = useState(false); const [copied, setCopied] = useState(false);
  const arLink = () => { const u = new URL(location.href); u.hash = ''; u.searchParams.set('ar', '1'); return u.toString(); };

  // dentro do Instagram/Facebook etc. a AR é bloqueada: avisamos e ensinamos a abrir no navegador
  const [app] = useState<string | null>(inAppName); const [hideNotice, setHideNotice] = useState(false);
  const [noGL] = useState(() => !hasWebGL());
  const android = /Android/i.test(navigator.userAgent);
  const openInChrome = () => {
    const u = new URL(arLink());
    location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u.toString())};end`;
  };

  useEffect(() => { if (noGL) return; import('@google/model-viewer').then(() => setReady(true)).catch(() => setError(true)); }, []);

  // gera o QR (biblioteca "qrcode", a mesma do admin) só quando o painel abre
  useEffect(() => {
    if (!qr) return;
    let off = false; setQrImg(null); setQrErr(false);
    (async () => {
      try {
        const mod: any = await import('qrcode');
        const url = await (mod.default ?? mod).toDataURL(arLink(), { width: 560, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#07185F', light: '#FFFFFF' } });
        if (!off) setQrImg(url);
      } catch { if (!off) setQrErr(true); }
    })();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setQr(false); };
    window.addEventListener('keydown', esc);
    return () => { off = true; window.removeEventListener('keydown', esc); };
  }, [qr]);

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(arLink()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sem permissão de área de transferência */ }
  };

  useEffect(() => {
    const el = ref.current; if (!el) return;
    const onLoad = async () => {
      el.scale = '1 1 1';
      const d = el.getDimensions();
      const c = calibrate({ width: d.x, height: d.y, depth: d.z }, physicalCm);
      el.scale = `${c.factor} ${c.factor} ${c.factor}`;
      // reenquadra a câmera para o novo tamanho do modelo
      try { await el.updateComplete; await el.updateFraming?.(); } catch { /* versões antigas não têm updateFraming */ }
      onCalibrated?.(c);
    };
    const onErr = () => { setError(true); onError?.(); };
    el.addEventListener('load', onLoad); el.addEventListener('error', onErr);
    return () => { el.removeEventListener('load', onLoad); el.removeEventListener('error', onErr); };
  }, [ready, glbUrl, physicalCm.width, physicalCm.depth, physicalCm.height]);

  // Ao abrir o guia, já carrega a AR própria (Android/Chrome) em segundo plano.
  const openGuide = () => {
    setGuide(true);
    isWebXRARSupported().then(ok => { if (ok) prepareWebXRAR(glbUrl).catch(() => {}); });
  };

  const startAR = async () => {
    setGuide(false); setArFailed(false); onARClick?.();
    try {
      if (usdzUrl && (support === 'quick-look' || isIOS())) { openQuickLook(usdzUrl, physicalCm.width); return; }
      if (await isWebXRARSupported()) {
        try { await startWebXRAR({ glbUrl, physicalCm }); return; } catch { /* cai para a AR nativa */ }
      }
      // Sem ARCore o Android não abre nada e não dá erro. Se a página não "sair" em ~3 s, o aparelho não tem AR.
      const left = watchLeave();
      await ref.current?.activateAR();
      if (!(await left)) setNoARHere(true);
    } catch { setArFailed(true); }
  };

  const ios = isIOS();
  const notice = app && !hideNotice ? (
    <div className="mb-3 rounded-[26px] border border-white/15 bg-white/10 p-4 text-left" role="status">
      <p className="font-display text-2xl font-extrabold uppercase leading-none tracking-tight">Abra no navegador</p>
      <p className="mt-2 text-sm text-white/75">O {app} bloqueia a realidade aumentada. Para ver o hambúrguer na sua mesa, abra este link no {ios ? 'Safari' : 'Chrome'}:</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-white/75">
        <li>Toque nos três pontinhos <b>⋯</b> no canto da tela.</li>
        <li>Escolha <b>“Abrir no navegador”</b>{ios ? ' (ou “Abrir no Safari”)' : ' (ou “Abrir no Chrome”)'}.</li>
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {android && <button type="button" className="btn !px-4 !py-2 !text-base" onClick={openInChrome}>Abrir no Chrome</button>}
        <button type="button" className="btn-ghost" onClick={copyLink}>{copied ? 'Link copiado!' : 'Copiar link'}</button>
      </div>
      <button type="button" className="mt-3 block text-xs text-white/60 underline underline-offset-4" onClick={() => setHideNotice(true)}>Continuar aqui mesmo</button>
    </div>
  ) : null;

  // aparelho sem WebGL ou modelo que não carregou: mostra a foto e uma mensagem clara, em vez de uma tela quebrada
  if (noGL || error) return (
    <div role="alert" className="text-center">
      {notice}
      {posterUrl && <img src={posterUrl} alt="" className="mx-auto aspect-square max-h-[50svh] w-full rounded-3xl object-contain" />}
      <p className="mt-3 text-sm text-white/80">
        {noGL
          ? 'Este aparelho não consegue abrir o 3D. Abra o cardápio em um celular mais novo para ver o hambúrguer girando e na sua mesa.'
          : 'Não foi possível carregar o modelo 3D agora. Tente de novo em instantes.'}
      </p>
      {onBack && <button type="button" className="mt-3 block w-full text-center text-sm text-white/80 underline underline-offset-4" onClick={onBack}>Ver foto</button>}
    </div>
  );
  if (!ready) return <div aria-busy="true" className="animate-pulse aspect-square bg-neutral-800" />;

  const MV = 'model-viewer' as any;
  return (
    <div>
      {notice}
      {/* translateZ(0) só em volta do 3D (evita o canvas sumir no Safari do iPhone); o guia fica fora para cobrir a tela toda */}
      <div style={{ transform: 'translateZ(0)' }}>
        <MV
          ref={ref}
          src={glbUrl}
          ios-src={usdzUrl ? `${usdzUrl}#allowsContentScaling=0` : undefined}
          poster={posterUrl}
          alt="Modelo 3D do produto"
          camera-controls
          disable-zoom
          disable-pan
          interaction-prompt="none"
          camera-orbit="0deg 75deg auto"
          touch-action="pan-y"
          shadow-intensity="1.2"
          exposure="1.1"
          environment-image="neutral"
          ar
          ar-modes="scene-viewer quick-look"
          ar-scale="fixed"
          ar-placement="floor"
          style={{ display: 'block', width: '100%', aspectRatio: '1 / 1', maxHeight: '60svh' }}
        >
          <button slot="ar-button" style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />
        </MV>
      </div>
      <p className="mt-2 text-center text-xs opacity-70">Imagem ilustrativa</p>
      {showAR && !notice && !noARHere && <button className="btn mt-3 w-full" onClick={desktop ? () => setQr(true) : openGuide}>VER NA MINHA MESA</button>}
      {noARHere && (
        <div role="status" className="mt-3 rounded-[26px] border border-white/15 bg-white/10 p-4 text-center">
          <p className="font-display text-xl font-extrabold uppercase leading-none tracking-tight">AR indisponível neste aparelho</p>
          <p className="mt-2 text-sm text-white/75">Este celular não é compatível com realidade aumentada (precisa do ARCore, do Google). Você continua podendo girar o hambúrguer em 3D aqui, e em um celular compatível ele aparece na sua mesa.</p>
        </div>
      )}
      {onBack && <button type="button" className="mt-3 block w-full text-center text-sm text-white/80 underline underline-offset-4" onClick={onBack}>Ver foto</button>}
      {arFailed && <p role="alert" className="mt-2 text-center text-sm text-gold">Não foi possível abrir a câmera de AR neste aparelho.</p>}
      {guide && createPortal(
        <ARGuide widthCm={physicalCm.width} heightCm={physicalCm.height} onStart={startAR} onClose={() => setGuide(false)} />,
        document.body,
      )}
      {qr && createPortal(
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/70 p-4 text-white" onClick={() => setQr(false)} role="dialog" aria-modal="true" aria-label="Abrir no celular">
          <div className="rise w-full max-w-sm rounded-[32px] border border-white/15 bg-navy p-6 text-center shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight">Veja na sua mesa</h3>
            <p className="mt-2 text-sm text-white/70">A realidade aumentada funciona no celular. Aponte a câmera para o QR Code e o hambúrguer abre direto em 3D.</p>
            <div className="mx-auto mt-5 grid h-56 w-56 place-items-center rounded-3xl bg-white p-3">
              {qrImg
                ? <img src={qrImg} alt="QR Code para abrir este hambúrguer no celular" className="h-full w-full" />
                : qrErr
                  ? <p className="text-xs text-neutral-700">Não foi possível gerar o QR Code. Use “Copiar link” e abra no celular.</p>
                  : <div className="h-full w-full animate-pulse rounded-xl bg-neutral-200" />}
            </div>
            <button type="button" className="btn-ghost mt-5" onClick={copyLink}>{copied ? 'Link copiado!' : 'Copiar link'}</button>
            <button type="button" className="mt-3 block w-full text-center text-sm text-white/80 underline underline-offset-4" onClick={() => setQr(false)}>Fechar</button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}