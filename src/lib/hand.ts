/** Matemática do "modo mão": pontos da mão (MediaPipe) → posição, giro e gesto de pinça. */
export interface LM { x: number; y: number }
export const VFOV = 60;      // campo de visão vertical estimado da câmera traseira (graus)
export const PALM_CM = 7;    // largura média da palma (base do indicador → base do mindinho)

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export const focalPx = (vh: number, vfov = VFOV) => (vh / 2) / Math.tan((vfov * Math.PI) / 360);
const dist = (a: LM, b: LM, vw: number, vh: number) => Math.hypot((a.x - b.x) * vw, (a.y - b.y) * vh);

/** Distância estimada da mão à câmera, em metros. */
export function handDepthM(lm: LM[], vw: number, vh: number, vfov = VFOV) {
  const palm = dist(lm[5], lm[17], vw, vh);
  return clamp((focalPx(vh, vfov) * (PALM_CM / 100)) / Math.max(palm, 1), 0.15, 1.2);
}
/** Quanto menor, mais fechada a pinça (ponta do polegar ↔ ponta do indicador, relativo ao tamanho da mão). */
export const pinchRatio = (lm: LM[], vw: number, vh: number) => dist(lm[4], lm[8], vw, vh) / Math.max(dist(lm[0], lm[9], vw, vh), 1);
/** Histerese: pega com pinça bem fechada, só solta quando abre bastante (evita "tremer"). */
export const nextGrab = (was: boolean, ratio: number) => (was ? ratio < 0.45 : ratio < 0.28);

/** Posição 3D (metros, câmera na origem olhando para -Z) do ponto de pinça, na profundidade z. */
export function pinchPoint(lm: LM[], vw: number, vh: number, z: number, vfov = VFOV) {
  const f = focalPx(vh, vfov);
  const px = ((lm[4].x + lm[8].x) / 2) * vw, py = ((lm[4].y + lm[8].y) / 2) * vh;
  return { x: ((px - vw / 2) / f) * z, y: (-(py - vh / 2) / f) * z, z: -z };
}
/** Giro da mão no plano da imagem (radianos). */
export const rollOf = (lm: LM[], vw: number, vh: number) => Math.atan2((lm[17].y - lm[5].y) * vh, (lm[17].x - lm[5].x) * vw);
export const angleDelta = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };