import { create } from 'zustand';
import { BEERS, BeerProduct } from '../data/beers';
import { shortestStep, wrapIndex } from '../utils/kilnhouse';

export interface FlyToken {
  id: number;
  beerIndex: number;
  fromRect: { left: number; top: number; width: number; height: number };
  quiet?: boolean;
}

interface KilnhouseState {
  active: number;
  dir: 1 | -1;
  hoveredCard: number | null;
  openCard: number | null;
  ready: boolean;
  entered: boolean;
  logoDone: boolean;
  cart: Record<string, number>;
  cartOpen: boolean;
  toast: { id: number; message: string } | null;
  flyTokens: FlyToken[];
  cartPopNonce: number;
  creditsOpen: boolean;

  setActive: (index: number, explicitDir?: 1 | -1) => void;
  next: (delta?: 1 | -1) => void;
  setHoveredCard: (index: number | null) => void;
  tapCard: (index: number) => void;
  closeCard: () => void;
  setReady: (ready: boolean) => void;
  setEntered: (entered: boolean) => void;
  setLogoDone: (done: boolean) => void;
  addToCart: (beerId: string, opts?: { quiet?: boolean; qty?: number; customToast?: string }) => void;
  removeFromCart: (beerId: string) => void;
  updateCartQty: (beerId: string, qty: number) => void;
  clearCart: () => void;
  setCartOpen: (open: boolean) => void;
  showToast: (message: string) => void;
  clearToast: (id: number) => void;
  launchFlyToken: (
    beerIndex: number,
    fromRect: { left: number; top: number; width: number; height: number },
    quiet?: boolean
  ) => void;
  removeFlyToken: (id: number) => void;
  setCreditsOpen: (open: boolean) => void;
}

let toastSeq = 1;
let flySeq = 1;

export const useKilnhouseStore = create<KilnhouseState>((set, get) => ({
  active: 0,
  dir: 1,
  hoveredCard: null,
  openCard: null,
  ready: false,
  entered: false,
  logoDone: false,
  cart: {},
  cartOpen: false,
  toast: null,
  flyTokens: [],
  cartPopNonce: 0,
  creditsOpen: false,

  setActive: (index, explicitDir) => {
    const prev = get().active;
    const nextIdx = wrapIndex(index, BEERS.length);
    if (nextIdx === prev) return;
    const step = shortestStep(prev, nextIdx, BEERS.length);
    const dir: 1 | -1 = explicitDir ?? (step >= 0 ? 1 : -1);
    set({ active: nextIdx, dir });
  },

  next: (delta = 1) => {
    const prev = get().active;
    const nextIdx = wrapIndex(prev + delta, BEERS.length);
    set({ active: nextIdx, dir: delta });
  },

  setHoveredCard: (index) => set({ hoveredCard: index }),

  tapCard: (index) =>
    set((s) => ({
      openCard: s.openCard === index ? null : index,
    })),

  closeCard: () => set({ openCard: null }),

  setReady: (ready) => set({ ready }),
  setEntered: (entered) => set({ entered }),
  setLogoDone: (logoDone) => set({ logoDone }),

  addToCart: (beerId, opts) => {
    const qty = opts?.qty ?? 1;
    const beer = BEERS.find((b) => b.id === beerId);
    set((s) => ({
      cart: {
        ...s.cart,
        [beerId]: (s.cart[beerId] ?? 0) + qty,
      },
      cartPopNonce: s.cartPopNonce + 1,
    }));
    if (!opts?.quiet) {
      const msg =
        opts?.customToast ??
        (beer ? `Added ${beer.name} (${beer.style}) to your cart` : 'Added to cart');
      get().showToast(msg);
    }
  },

  removeFromCart: (beerId) =>
    set((s) => {
      const next = { ...s.cart };
      delete next[beerId];
      return { cart: next };
    }),

  updateCartQty: (beerId, qty) =>
    set((s) => {
      const next = { ...s.cart };
      if (qty <= 0) {
        delete next[beerId];
      } else {
        next[beerId] = qty;
      }
      return { cart: next };
    }),

  clearCart: () => set({ cart: {} }),

  setCartOpen: (cartOpen) => set({ cartOpen }),

  showToast: (message) => {
    const id = ++toastSeq;
    set({ toast: { id, message } });
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().clearToast(id);
      }, 2400);
    }
  },

  clearToast: (id) =>
    set((s) => (s.toast && s.toast.id === id ? { toast: null } : s)),

  launchFlyToken: (beerIndex, fromRect, quiet) => {
    const id = ++flySeq;
    set((s) => ({
      flyTokens: [...s.flyTokens, { id, beerIndex, fromRect, quiet }],
    }));
  },

  removeFlyToken: (id) =>
    set((s) => ({
      flyTokens: s.flyTokens.filter((t) => t.id !== id),
    })),

  setCreditsOpen: (creditsOpen) => set({ creditsOpen }),
}));

export function getCartCount(cart: Record<string, number>): number {
  let sum = 0;
  for (const k in cart) sum += cart[k];
  return sum;
}

export function getCartSubtotal(cart: Record<string, number>): number {
  let sum = 0;
  for (const b of BEERS) {
    sum += (cart[b.id] ?? 0) * b.price;
  }
  return sum;
}

export function applyBeerRootVars(beer: BeerProduct): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--accent', beer.colors.accent);
  root.style.setProperty('--deep', beer.colors.deep);
  root.style.setProperty('--bg-wash', beer.colors.bgWash);
}

// Keep root CSS variables synchronized via store subscription (avoids re-rendering root)
if (typeof window !== 'undefined') {
  applyBeerRootVars(BEERS[0]);
  useKilnhouseStore.subscribe((state, prevState) => {
    if (state.active !== prevState.active) {
      applyBeerRootVars(BEERS[state.active]);
    }
  });
}
