import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CartLine } from './whatsapp';

interface Ctx {
  lines: CartLine[]; add: (l: CartLine) => void; setQty: (i: number, q: number) => void; clear: () => void;
  open: boolean; setOpen: (b: boolean) => void; setScope: (slug: string) => void;
}
const C = createContext<Ctx>(null as any);
export const useCart = () => useContext(C);

const key = (scope: string) => `cart2:${scope}`;
const read = (scope: string): CartLine[] => { try { return JSON.parse(localStorage.getItem(key(scope)) || '[]'); } catch { return []; } };

/** O carrinho é guardado por restaurante (slug). Antes de saber o restaurante, fica vazio. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<{ scope: string | null; lines: CartLine[] }>({ scope: null, lines: [] });
  const [open, setOpen] = useState(false);
  const setScope = useCallback((slug: string) => setSt(s => (s.scope === slug ? s : { scope: slug, lines: read(slug) })), []);
  const add = (l: CartLine) => setSt(s => ({ ...s, lines: [...s.lines, l] }));
  const setQty = (i: number, q: number) => setSt(s => ({ ...s, lines: q <= 0 ? s.lines.filter((_, k) => k !== i) : s.lines.map((l, k) => (k === i ? { ...l, qty: q } : l)) }));
  const clear = () => setSt(s => ({ ...s, lines: [] }));
  useEffect(() => { if (st.scope) try { localStorage.setItem(key(st.scope), JSON.stringify(st.lines)); } catch { /* sem espaço */ } }, [st]);
  return <C.Provider value={{ lines: st.lines, add, setQty, clear, open, setOpen, setScope }}>{children}</C.Provider>;
}