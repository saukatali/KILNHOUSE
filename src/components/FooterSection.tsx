import { useEffect, useState } from 'react';
import { ArrowUpLeft, ArrowUpRight, X } from 'lucide-react';
import { BEERS, MODEL_CREDITS } from '../data/beers';
import { scrollToTop } from '../engine/scrollDirector';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { getTaproomStatus, isValidEmail } from '../utils/kilnhouse';

const WORDMARK_LETTERS = 'KILNHOUSE'.split('');

export function FooterSection() {
  const showToast = useKilnhouseStore((s) => s.showToast);
  const creditsOpen = useKilnhouseStore((s) => s.creditsOpen);
  const setCreditsOpen = useKilnhouseStore((s) => s.setCreditsOpen);

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [taproomStatus, setTaproomStatus] = useState(() => getTaproomStatus());

  useEffect(() => {
    const id = window.setInterval(() => {
      setTaproomStatus(getTaproomStatus());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setEmailError('Drop a real email so we can ping you on fresh pours.');
      return;
    }
    setEmailError('');
    setSubscribed(true);
    setEmail('');
    showToast("You're on the can list! Fresh drop alerts incoming.");
  };

  return (
    <footer
      id="section-footer"
      data-testid="footer-section"
      className="relative z-30 w-full bg-[#120d0a] text-[#f5efe4] overflow-hidden"
    >
      {/* Thin 3px 6-beer rainbow top stripe */}
      <div
        className="w-full h-[3px]"
        style={{
          background:
            'linear-gradient(90deg, #d23a22 0%, #e9a800 22%, #ff7a45 42%, #2457d6 65%, #9b2f7c 85%, #c9962f 100%)',
        }}
      />

      {/* Warm bottom ambient glow */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-30"
        style={{
          background:
            'radial-gradient(ellipse at 50% 100%, rgba(242,103,53,0.45), transparent 72%)',
        }}
      />

      <div className="relative max-w-[1380px] mx-auto px-5 sm:px-10 pt-14 sm:pt-18 pb-8">
        {/* Top Row: Newsletter Left + Taproom / Hours / Follow Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 sm:pb-16">
          {/* Newsletter Column */}
          <div className="lg:col-span-5">
            <p className="font-serif-ed italic text-lg sm:text-xl text-[#f26735] mb-1">
              fresh drops, first
            </p>
            <h2 className="font-display font-black uppercase text-3xl sm:text-[42px] leading-[1.02] tracking-tight mb-6">
              GET ON THE{' '}
              <span
                style={{
                  color: 'transparent',
                  WebkitTextStroke: '1.5px #f5efe4',
                }}
              >
                CAN LIST
              </span>
            </h2>

            {subscribed ? (
              <div
                data-testid="newsletter-success"
                className="py-3.5 px-4 rounded-2xl bg-[#f26735]/15 border border-[#f26735]/40 text-sm text-[#ffd9c7]"
              >
                You&apos;re in. First dibs on every small-batch Bengaluru release.
              </div>
            ) : (
              <form onSubmit={handleSubscribe} noValidate className="max-w-md">
                <div className="flex items-center gap-3 pb-2.5 border-b border-white/25 focus-within:border-[#f26735] transition-colors">
                  <label htmlFor="kiln-email-input" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="kiln-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError('');
                    }}
                    placeholder="you@email.com"
                    className="flex-1 bg-transparent text-base text-white placeholder:text-white/35 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-full bg-[#f26735] hover:bg-[#ff7847] text-white font-display font-bold text-xs tracking-wider uppercase transition-colors cursor-pointer shrink-0"
                  >
                    JOIN →
                  </button>
                </div>
                {emailError && (
                  <p role="alert" className="mt-2 text-xs text-[#ff8b66]">
                    {emailError}
                  </p>
                )}
              </form>
            )}
          </div>

          {/* Taproom, Hours, Follow */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-6 lg:pl-8">
            <div className="sm:border-l border-white/10 sm:pl-6">
              <h3 className="text-[11px] font-bold tracking-[0.16em] uppercase text-white/45 mb-3">
                TAPROOM
              </h3>
              <p className="text-sm font-medium leading-relaxed text-white/90">
                Old Airport Road
                <br />
                Bengaluru
              </p>
              <a
                href="https://maps.google.com/?q=Old+Airport+Road+Bengaluru"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs text-white/60 hover:text-[#f26735] transition-colors"
              >
                <span>Get directions</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="sm:border-l border-white/10 sm:pl-6">
              <h3 className="text-[11px] font-bold tracking-[0.16em] uppercase text-white/45 mb-3">
                HOURS
              </h3>
              <p className="text-sm font-medium leading-relaxed text-white/90">
                Wed – Sun
                <br />
                4 pm – 11 pm
              </p>
              <div
                data-testid="taproom-live-status"
                className="mt-3 inline-flex items-center gap-2 text-xs text-white/65"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: taproomStatus.isOpen ? '#4ade80' : '#9ca3af' }}
                />
                <span>{taproomStatus.label}</span>
              </div>
            </div>

            <div className="sm:border-l border-white/10 sm:pl-6">
              <h3 className="text-[11px] font-bold tracking-[0.16em] uppercase text-white/45 mb-3">
                FOLLOW
              </h3>
              <ul className="space-y-2 text-sm font-medium">
                {['Instagram', 'YouTube', 'X / Twitter'].map((label) => (
                  <li key={label}>
                    <a
                      href="#section-footer"
                      onClick={(e) => {
                        e.preventDefault();
                        showToast(`Follow @kilnhousebrew on ${label}`);
                      }}
                      className="inline-flex items-center gap-1.5 text-white/85 hover:text-[#f26735] transition-colors"
                    >
                      <span>{label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Massive Interactive KILNHOUSE Wordmark + Spinning Back-To-Top Sticker */}
        <div className="relative flex items-center justify-center py-4 sm:py-6">
          <div
            className="w-full flex items-center justify-between select-none"
            onMouseLeave={() => setHoverIdx(null)}
          >
            {WORDMARK_LETTERS.map((ch, idx) => {
              const dist = hoverIdx === null ? 99 : Math.abs(idx - hoverIdx);
              const isNear = dist <= 1;
              const color =
                hoverIdx !== null && dist <= 2
                  ? BEERS[idx % BEERS.length].colors.accent
                  : '#f26735';
              return (
                <span
                  key={idx}
                  onMouseEnter={() => setHoverIdx(idx)}
                  className="kiln-ink-texture font-display font-black uppercase leading-[0.82] transition-all duration-300 cursor-default"
                  style={{
                    fontSize: 'clamp(3rem, 13.8vw, 13.4rem)',
                    color,
                    transform: isNear
                      ? `translateY(${dist === 0 ? -14 : -6}px) scaleX(${dist === 0 ? 1.1 : 1.04})`
                      : 'translateY(0px) scaleX(1)',
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>

          {/* Back to Top Circular Sticker */}
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to the top"
            className="absolute -top-6 right-1 sm:right-2 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#18130f] border border-white/25 text-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-transform cursor-pointer"
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full animate-spin-slow">
              <defs>
                <path
                  id="back-top-circle"
                  d="M 50, 50 m -36, 0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
                />
              </defs>
              <text fill="#f5efe4" fontSize="9.2" fontWeight="700" letterSpacing="2">
                <textPath href="#back-top-circle">
                  BACK TO THE TOP ✦ BACK TO THE TOP ✦
                </textPath>
              </text>
            </svg>
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white text-[#120d0a] flex items-center justify-center">
              <ArrowUpLeft className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.8]" />
            </span>
          </button>
        </div>

        {/* Bottom Legal & Credits Row */}
        <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/55">
          <div>
            © 2026 Kilnhouse · Brewed loud in Bengaluru.{' '}
            <span className="font-serif-ed italic text-[#f29166]">Drink it cold, drink it fresh.</span>
          </div>

          <button
            type="button"
            onClick={() => setCreditsOpen(true)}
            className="underline underline-offset-4 hover:text-white transition-colors cursor-pointer"
          >
            Credits
          </button>

          <div>Please drink responsibly. For adults of legal drinking age only.</div>
        </div>
      </div>

      {/* Collapsible / Modal Credits List */}
      {creditsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="3D Assets & Typography Credits"
          onClick={() => setCreditsOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-[#1a1410] border border-white/15 p-6 sm:p-8 text-[#f5efe4] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-display font-black uppercase text-xl tracking-tight">
                3D ASSETS &amp; CREDITS
              </h3>
              <button
                type="button"
                onClick={() => setCreditsOpen(false)}
                aria-label="Close credits"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-3.5 text-sm">
              {MODEL_CREDITS.map((c) => (
                <li key={c.item} className="pb-3 border-b border-white/10 last:border-0 last:pb-0">
                  <div className="font-semibold text-[#f5efe4]">{c.item}</div>
                  <div className="text-xs text-white/60 mt-0.5">{c.credit}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </footer>
  );
}
