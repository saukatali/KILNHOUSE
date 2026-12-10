import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { BEERS } from '../data/beers';
import { RIG } from '../engine/rig';
import { getLenis, scrollToSection, scrollToTop } from '../engine/scrollDirector';
import {
  getCartCount,
  getCartSubtotal,
  useKilnhouseStore,
} from '../store/useKilnhouseStore';
import { formatINR } from '../utils/kilnhouse';
import { KilnLogoSVG } from './KilnLogoSVG';

const NAV_LINKS = [
  { id: 'beers', label: 'Beers', target: 'section-hero', num: '01' },
  { id: 'dive', label: 'Dive in', target: 'section-dive', num: '02' },
  { id: 'flavour', label: 'Flavour', target: 'section-flavour', num: '03' },
  { id: 'shop', label: 'Shop', target: 'section-range', num: '04' },
] as const;

export function Navbar() {
  const active = useKilnhouseStore((s) => s.active);
  const cart = useKilnhouseStore((s) => s.cart);
  const cartOpen = useKilnhouseStore((s) => s.cartOpen);
  const setCartOpen = useKilnhouseStore((s) => s.setCartOpen);
  const updateCartQty = useKilnhouseStore((s) => s.updateCartQty);
  const removeFromCart = useKilnhouseStore((s) => s.removeFromCart);
  const clearCart = useKilnhouseStore((s) => s.clearCart);
  const showToast = useKilnhouseStore((s) => s.showToast);
  const toast = useKilnhouseStore((s) => s.toast);
  const cartPopNonce = useKilnhouseStore((s) => s.cartPopNonce);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<'beers' | 'dive' | 'flavour' | 'shop'>('beers');
  const [darkGlass, setDarkGlass] = useState(false);
  const [badgePop, setBadgePop] = useState(false);

  const navLinkRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 68 });

  const beer = BEERS[active];
  const cartCount = getCartCount(cart);
  const subtotal = getCartSubtotal(cart);

  // Poll RIG nav state gently via rAF without re-rendering when unchanged
  useEffect(() => {
    let raf = 0;
    const sync = () => {
      if (RIG.activeSection !== activeNav) {
        setActiveNav(RIG.activeSection);
      }
      if (RIG.darkNav !== darkGlass) {
        setDarkGlass(RIG.darkNav);
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, [activeNav, darkGlass]);

  // Measure active link capsule pill position
  useEffect(() => {
    const el = navLinkRefs.current[activeNav];
    if (el) {
      setPillStyle({ left: el.offsetLeft, width: el.offsetWidth });
    }
  }, [activeNav]);

  // Elastic pop on cart count increment
  useEffect(() => {
    if (cartPopNonce === 0) return;
    setBadgePop(true);
    const t = window.setTimeout(() => setBadgePop(false), 360);
    return () => window.clearTimeout(t);
  }, [cartPopNonce]);

  // Pause Lenis when mobile menu or cart drawer is open
  useEffect(() => {
    if (mobileMenuOpen || cartOpen) {
      getLenis()?.stop();
    } else {
      getLenis()?.start();
    }
  }, [mobileMenuOpen, cartOpen]);

  const handleLinkClick = (target: string) => {
    setMobileMenuOpen(false);
    if (target === 'section-hero') {
      scrollToTop();
    } else {
      scrollToSection(target);
    }
  };

  const handleCheckout = () => {
    if (cartCount === 0) return;
    clearCart();
    setCartOpen(false);
    showToast(`Order placed for ${cartCount} chilled cans! See you at Old Airport Road.`);
  };

  return (
    <>
      <header className="fixed top-2.5 inset-x-0 z-40 px-3 sm:px-5 pointer-events-none flex justify-center">
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto w-full max-w-[960px] h-[58px] rounded-full flex items-center justify-between px-2.5 sm:px-3.5 transition-colors duration-500 shadow-[0_10px_30px_rgba(22,18,14,0.12)]"
          style={{
            background: darkGlass
              ? `linear-gradient(90deg, rgba(22,18,16,0.92) 0%, rgba(30,22,18,0.88) 72%, color-mix(in srgb, ${beer.colors.accent} 32%, rgba(22,18,16,0.92)) 100%)`
              : `linear-gradient(90deg, rgba(252,248,242,0.95) 0%, rgba(252,248,242,0.92) 70%, color-mix(in srgb, ${beer.colors.accent} 22%, rgba(252,248,242,0.95)) 100%)`,
            border: darkGlass
              ? `1px solid color-mix(in srgb, ${beer.colors.accent} 45%, rgba(255,255,255,0.14))`
              : `1px solid color-mix(in srgb, ${beer.colors.accent} 38%, rgba(255,255,255,0.7))`,
          }}
        >
          {/* Left: Living Logo + KILNHOUSE Wordmark */}
          <button
            type="button"
            onClick={scrollToTop}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full focus-visible:outline-2 shrink-0 cursor-pointer"
            aria-label="Kilnhouse Home — Back to top"
          >
            <KilnLogoSVG
              className="w-8 h-9 shrink-0"
              brandColor={beer.colors.deep}
              liquidLevel={0.76}
            />
            <span className="font-display font-black tracking-tight text-lg leading-none whitespace-nowrap">
              <span style={{ color: darkGlass ? '#ffffff' : '#16120e' }}>KILN</span>
              <span style={{ color: beer.colors.accent }}>HOUSE</span>
            </span>
          </button>

          {/* Center: Desktop Links with sliding active capsule */}
          <div className="hidden md:flex relative items-center gap-1">
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 rounded-full transition-all duration-500"
              style={{
                left: pillStyle.left,
                width: pillStyle.width,
                backgroundColor: beer.colors.deep,
                transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
            {NAV_LINKS.map((link) => {
              const isAct = activeNav === link.id;
              return (
                <button
                  key={link.id}
                  ref={(el) => {
                    navLinkRefs.current[link.id] = el;
                  }}
                  type="button"
                  onClick={() => handleLinkClick(link.target)}
                  className="relative z-10 px-4 py-2 text-sm font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    color: isAct
                      ? '#ffffff'
                      : darkGlass
                        ? 'rgba(255,255,255,0.85)'
                        : '#1f1914',
                  }}
                >
                  {link.label}
                </button>
              );
            })}
          </div>

          {/* Right: Cart pill + Mobile burger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              id="kiln-cart-button"
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart, ${cartCount} items`}
              className="flex items-center gap-2.5 pl-4 pr-1.5 py-1.5 rounded-full text-sm font-semibold text-white transition-transform duration-300 cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: beer.colors.accent,
                transform: badgePop ? 'scale(1.06, 0.92)' : 'scale(1)',
              }}
            >
              <span>Cart</span>
              <span
                id="kiln-cart-badge"
                data-testid="cart-count"
                className="w-7 h-7 rounded-full bg-white text-[#16120e] font-bold text-xs flex items-center justify-center tabular-nums transition-transform duration-300"
                style={{
                  transform: badgePop ? 'scale(1.38)' : 'scale(1)',
                }}
              >
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-10 h-10 rounded-full flex flex-col items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: darkGlass ? 'rgba(255,255,255,0.12)' : 'rgba(22,18,14,0.08)',
                color: darkGlass ? '#ffffff' : '#16120e',
              }}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <>
                  <span className="w-4 h-0.5 bg-current rounded-full" />
                  <span className="w-4 h-0.5 bg-current rounded-full" />
                </>
              )}
            </button>
          </div>
        </nav>
      </header>

      {/* Toast Notification Pill under Nav */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="kiln-toast"
          className="fixed top-[78px] left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#16120e] text-[#f7f3eb] text-sm font-medium shadow-xl flex items-center gap-2.5 border border-white/10 max-w-[92vw]"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: beer.colors.accent }}
          />
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      {/* Full-Screen Mobile Menu Overlay */}
      <div
        className={`fixed inset-0 z-40 md:hidden bg-[#14100d] text-[#f2ece1] flex flex-col justify-between px-7 pt-28 pb-10 transition-all duration-500 ${
          mobileMenuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        style={{
          clipPath: mobileMenuOpen ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)',
        }}
        aria-hidden={!mobileMenuOpen}
      >
        <div className="flex flex-col gap-5">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleLinkClick(link.target)}
              className="flex items-baseline gap-4 text-left group cursor-pointer"
            >
              <span className="text-xs font-mono opacity-45">{link.num}</span>
              <span className="font-display font-black text-4xl tracking-tight group-hover:translate-x-2 transition-transform">
                {link.label.toUpperCase()}
              </span>
            </button>
          ))}
        </div>

        <div className="border-t border-white/15 pt-5 text-xs text-white/60 flex justify-between">
          <span>Old Airport Road, Bengaluru</span>
          <span>Wed – Sun · 4 pm – 11 pm</span>
        </div>
      </div>

      {/* Interactive Cart Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55"
          role="dialog"
          aria-modal="true"
          aria-label="Your Kilnhouse Cart"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-[#18130f] text-[#f5efe4] shadow-2xl flex flex-col border-l border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5" style={{ color: beer.colors.accent }} />
                <h2 className="font-display font-black text-xl tracking-tight">
                  YOUR CART ({cartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3.5">
              {cartCount === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 opacity-75">
                  <KilnLogoSVG className="w-16 h-20 mb-4" brandColor={beer.colors.accent} />
                  <p className="font-serif-ed italic text-xl mb-1">Your fridge is empty.</p>
                  <p className="text-sm text-white/60 max-w-xs">
                    Pick a single tallboy or build a custom six-pack and save 12%.
                  </p>
                </div>
              ) : (
                BEERS.filter((b) => (cart[b.id] ?? 0) > 0).map((b) => {
                  const qty = cart[b.id] ?? 0;
                  return (
                    <div
                      key={b.id}
                      className="flex items-center gap-4 p-3.5 rounded-2xl bg-white/5 border border-white/10"
                    >
                      <div
                        className="w-12 h-16 rounded-xl flex items-center justify-center font-label font-black text-xs text-center leading-tight shrink-0"
                        style={{
                          backgroundColor: b.colors.can,
                          color: b.colors.labelInk,
                        }}
                      >
                        {b.name}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-display font-bold text-sm truncate">{b.name}</div>
                        <div className="text-xs text-white/60">{b.style} · {b.volume}</div>
                        <div className="text-sm font-semibold mt-1 tabular-nums" style={{ color: b.colors.accent }}>
                          {formatINR(b.price * qty)}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(b.id, qty - 1)}
                          aria-label={`Decrease quantity of ${b.name}`}
                          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(b.id, qty + 1)}
                          aria-label={`Increase quantity of ${b.name}`}
                          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(b.id)}
                          aria-label={`Remove ${b.name} from cart`}
                          className="ml-1 w-7 h-7 rounded-full hover:bg-red-500/20 text-white/55 hover:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {cartCount > 0 && (
              <div className="px-6 py-5 border-t border-white/10 bg-black/25 space-y-3">
                <div className="flex items-center justify-between text-sm text-white/70">
                  <span>Subtotal ({cartCount} cans)</span>
                  <span className="font-display font-black text-xl text-white tabular-nums">
                    {formatINR(subtotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full py-3.5 rounded-full font-display font-black text-sm tracking-wide text-white cursor-pointer transition-transform active:scale-98"
                  style={{ backgroundColor: beer.colors.accent }}
                >
                  CHILL &amp; CHECKOUT →
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
