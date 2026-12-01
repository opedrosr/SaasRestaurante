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

/** O web component só é importado quando o visualizador é montado (lazy). */
export default function ProductModelViewer({ glbUrl, usdzUrl, posterUrl, physicalCm, showAR = true, onARClick, onCalibrated, onError, onBack }: Props) {
  const ref = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [guide, setGuide] = useState(false);
  const [arFailed, setArFailed] = useState(false);
  const support = detectAR();

  useEffect(() => { import('@google/model-viewer').then(() => setReady(true)).catch(() => setError(true)); }, []);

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
      await ref.current?.activateAR();
    } catch { setArFailed(true); }
  };

  if (error) return <p role="alert">Não foi possível carregar o modelo 3D deste produto.</p>;
  if (!ready) return <div aria-busy="true" className="animate-pulse aspect-square bg-neutral-800" />;

  const MV = 'model-viewer' as any;
  return (
    <div>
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
      {showAR && <button className="btn mt-3 w-full" onClick={openGuide}>VER NA MINHA MESA</button>}
      {onBack && <button type="button" className="mt-3 block w-full text-center text-sm text-white/80 underline underline-offset-4" onClick={onBack}>Ver foto</button>}
      {arFailed && <p role="alert" className="mt-2 text-center text-sm text-gold">Não foi possível abrir a câmera de AR neste aparelho.</p>}
      {guide && createPortal(
        <ARGuide widthCm={physicalCm.width} heightCm={physicalCm.height} onStart={startAR} onClose={() => setGuide(false)} />,
        document.body,
      )}
    </div>
  );
}