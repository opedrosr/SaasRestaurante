// @ts-nocheck — 'three' e o MediaPipe são carregados dinamicamente e não têm tipos instalados.
import { useEffect, useRef, useState } from 'react';
import { prepareWebXRAR } from '../lib/webxrAR';
import { calibrate } from '../lib/scale';
import { VFOV, handDepthM, pinchRatio, pinchPoint, rollOf, angleDelta, nextGrab } from '../lib/hand';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

interface Props { glbUrl: string; physicalCm: { width: number; depth: number; height: number }; onClose: () => void }

/** Câmera + reconhecimento da mão: pegar (pinça), mover, girar o pulso e trazer perto/longe. Experimental. */
export default function HandMode({ glbUrl, physicalCm, onClose }: Props) {
  const wrap = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const dims = useRef({ vw: 0, vh: 0 });
  const [msg, setMsg] = useState('Abrindo a câmera…'); const [err, setErr] = useState('');
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let alive = true, raf = 0, stream: any = null, renderer: any = null, landmarker: any = null;
    const fit = () => {
      const { vw, vh } = dims.current; if (!vw) return;
      const s = Math.min(window.innerWidth / vw, window.innerHeight / vh);
      setBox({ w: Math.round(vw * s), h: Math.round(vh * s) });
    };
    window.addEventListener('resize', fit);

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (!alive) { stream.getTracks().forEach((t: any) => t.stop()); return; }
        const v = video.current!; v.srcObject = stream; await v.play();
        const vw = v.videoWidth, vh = v.videoHeight; dims.current = { vw, vh }; fit();
        setMsg('Carregando o reconhecimento de mão…');

        const [{ THREE, gltf }, mp] = await Promise.all([prepareWebXRAR(glbUrl), import(/* @vite-ignore */ `${MP}/vision_bundle.mjs`)]);
        const fileset = await mp.FilesetResolver.forVisionTasks(`${MP}/wasm`);
        const make = (d: string) => mp.HandLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: MODEL, delegate: d }, runningMode: 'VIDEO', numHands: 1 });
        try { landmarker = await make('GPU'); } catch { landmarker = await make('CPU'); }
        if (!alive) return;

        // modelo no tamanho real cadastrado, com a origem no centro
        const model = gltf.scene.clone(true);
        const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
        model.scale.multiplyScalar(calibrate({ width: size.x, depth: size.z, height: size.y }, physicalCm).factor);
        const holder = new THREE.Group(); holder.add(model);
        model.position.sub(new THREE.Box3().setFromObject(holder).getCenter(new THREE.Vector3()));

        renderer = new THREE.WebGLRenderer({ canvas: canvas.current, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(VFOV, vw / vh, 0.01, 10);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2.4));
        const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(1, 2, 1); scene.add(sun);
        scene.add(holder);

        const target = new THREE.Vector3(0, -0.02, -0.4); holder.position.copy(target);
        let targetYaw = 0, grab = false, roll0 = 0, yaw0 = 0, last = '', lastT = -1, W = 0, H = 0;
        const say = (s: string, text: string) => { if (s !== last) { last = s; setMsg(text); } };
        say('none', 'Mostre a mão para a câmera traseira, com a palma aberta.');

        const loop = () => {
          raf = requestAnimationFrame(loop);
          if (v.readyState >= 2 && v.currentTime !== lastT) {
            lastT = v.currentTime;
            const lm = landmarker.detectForVideo(v, performance.now()).landmarks?.[0];
            if (!lm) { grab = false; say('none', 'Mostre a mão para a câmera traseira, com a palma aberta.'); }
            else {
              grab = nextGrab(grab, pinchRatio(lm, vw, vh));
              if (grab) {
                const p = pinchPoint(lm, vw, vh, handDepthM(lm, vw, vh));
                target.set(p.x, p.y, p.z);
                const roll = rollOf(lm, vw, vh);
                if (last !== 'grab') { roll0 = roll; yaw0 = targetYaw; }
                targetYaw = yaw0 + angleDelta(roll, roll0) * 1.5;
                say('grab', 'Segurando! Mova a mão, gire o pulso para girar e aproxime ou afaste para trazer mais perto.');
              } else say('hand', 'Junte polegar e indicador (pinça) para pegar o hambúrguer.');
            }
          }
          holder.position.lerp(target, 0.35);
          holder.rotation.y += (targetYaw - holder.rotation.y) * 0.35;
          const r = wrap.current?.getBoundingClientRect();
          if (r && (r.width !== W || r.height !== H)) { W = r.width; H = r.height; renderer.setSize(W, H, false); }
          renderer.render(scene, camera);
        };
        loop();
      } catch (e: any) {
        console.error(e);
        setErr(e?.name === 'NotAllowedError' ? 'Permissão da câmera negada. Libere a câmera nas configurações do navegador.' : 'Não foi possível iniciar o modo mão neste aparelho.');
      }
    })();

    return () => {
      alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', fit);
      stream?.getTracks().forEach((t: any) => t.stop());
      try { landmarker?.close(); } catch { /* ok */ } try { renderer?.dispose(); } catch { /* ok */ }
    };
  }, [glbUrl]);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black text-white">
      <div ref={wrap} className="relative" style={{ width: box.w, height: box.h }}>
        <video ref={video} playsInline muted autoPlay className="absolute inset-0 h-full w-full" />
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      </div>
      <button className="btn-ghost absolute left-4 top-4" onClick={onClose}>Sair</button>
      <span className="absolute right-4 top-4 rounded-full bg-black/55 px-3 py-1 text-xs">Experimental</span>
      <div className="absolute inset-x-4 bottom-6 text-center">
        {err ? <p role="alert" className="inline-block rounded-2xl bg-black/70 px-4 py-2 text-sm text-red-300">{err}</p>
          : <p className="inline-block rounded-2xl bg-black/65 px-4 py-2 text-sm">{msg}</p>}
        <p className="mt-2 text-[11px] text-white/60">O tamanho é estimado pela sua mão e pode variar. Para o tamanho real, use “Ver na minha mesa”.</p>
      </div>
    </div>
  );
}