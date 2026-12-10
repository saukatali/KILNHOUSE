import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { BEERS } from '../data/beers';
import { RIG } from '../engine/rig';
import { useKilnhouseStore } from '../store/useKilnhouseStore';
import { clamp01 } from '../utils/kilnhouse';
import { Stage } from './Stage';

interface TokenWord {
  word: string;
  markIdx: number; // -1 if none, 0..2 for marked phrases
  isMarkEnd: boolean;
}

export function ReadTheCanSection() {
  const active = useDeferredValue(useKilnhouseStore((s) => s.active));
  const beer = BEERS[active];

  const [readProgress, setReadProgress] = useState(0);
  const [spotOpacity, setSpotOpacity] = useState(0);
  const lastQuantRef = useRef(-1);

  // Tokenize description and tag marked phrases in reading order
  const words = useMemo<TokenWord[]>(() => {
    const raw = beer.description.split(' ');
    const markStarts: Array<{ start: number; end: number; idx: number }> = [];
    const lowerDesc = beer.description.toLowerCase();

    beer.marks.forEach((m, mIdx) => {
      const phraseLower = m.phrase.toLowerCase();
      const charIdx = lowerDesc.indexOf(phraseLower);
      if (charIdx >= 0) {
        const prefixWords = lowerDesc.slice(0, charIdx).trim();
        const startWord = prefixWords ? prefixWords.split(/\s+/).length : 0;
        const phraseLen = phraseLower.split(/\s+/).length;
        markStarts.push({ start: startWord, end: startWord + phraseLen - 1, idx: mIdx });
      }
    });

    return raw.map((w, i) => {
      const hit = markStarts.find((ms) => i >= ms.start && i <= ms.end);
      return {
        word: w,
        markIdx: hit ? hit.idx : -1,
        isMarkEnd: hit ? i === hit.end : false,
      };
    });
  }, [beer]);

  useEffect(() => {
    let raf = 0;
    const sync = () => {
      const r = RIG.read;
      const sp = RIG.spot;
      const quant = Math.round(r * 200) * 1000 + Math.round(sp * 50);
      if (quant !== lastQuantRef.current) {
        lastQuantRef.current = quant;
        setReadProgress(r);
        setSpotOpacity(sp);
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, []);

  const wordCursor = clamp01((readProgress - 0.08) / 0.78) * words.length;
  const wordsRead = Math.min(words.length, Math.floor(wordCursor));

  // Determine which brewer's note is currently active based on reading cursor
  const activeMarkIdx = useMemo(() => {
    let latest = 0;
    for (let i = 0; i < words.length; i++) {
      if (words[i].markIdx >= 0 && wordCursor >= i + 0.35) {
        latest = words[i].markIdx;
      }
    }
    return latest;
  }, [words, wordCursor]);

  const activeMark = beer.marks[activeMarkIdx];
  const progressPct = Math.round(clamp01(readProgress) * 100);

  return (
    <Stage
      id="section-read"
      heightClass="h-[300svh]"
      back={
        <div
          className="relative w-full h-full bg-[#090605] overflow-hidden transition-opacity duration-300"
          style={{ opacity: Math.max(0.95, spotOpacity) }}
        >
          {/* Warm orange spotlight halo behind the right-side can */}
          <div
            className="absolute right-[-6%] top-1/2 -translate-y-1/2 w-[72vw] sm:w-[58vw] h-[72vh] rounded-full blur-3xl pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(255,112,38,0.42) 0%, rgba(168,54,14,0.22) 45%, rgba(9,6,5,0) 74%)',
            }}
          />
          {/* Crisp horizontal spotlight beam aligned with the reading line */}
          <div
            className="absolute inset-x-0 top-[46%] h-[3px] pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,130,52,0.05) 0%, rgba(255,148,66,0.55) 45%, rgba(255,180,96,0.9) 70%, rgba(255,130,52,0.08) 100%)',
              boxShadow: '0 0 28px 6px rgba(255,120,42,0.38)',
            }}
          />
        </div>
      }
      front={
        <div className="relative w-full h-full flex flex-col justify-between px-5 sm:px-10 pt-24 pb-10 text-[#f5efe4]">
          {/* Top-left label */}
          <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-white/55">
            (02) READ THE CAN
          </div>

          {/* Left-side word-by-word illuminated reading panel */}
          <div className="my-auto sm:my-auto mt-auto sm:mt-auto max-w-xl bg-gradient-to-t from-[#090605]/90 via-[#090605]/65 to-transparent sm:bg-none p-4 sm:p-0 rounded-2xl">
            {/* Turn it around eyebrow */}
            <div className="flex items-center gap-2 text-[#f08b46] mb-1.5">
              <RotateCw
                className="w-4 h-4 shrink-0"
                style={{ transform: `rotate(${readProgress * 360}deg)` }}
              />
              <span className="font-serif-ed italic text-base sm:text-lg">turn it around —</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase text-white/55 mb-5">
              <span>BACK OF THE {beer.name} CAN</span>
              <span className="w-5 h-px bg-white/25" />
              <span>{beer.style}</span>
              <span className="w-5 h-px bg-white/25" />
              <span>{beer.abv} ABV</span>
            </div>

            {/* Big editorial quote illuminated word-by-word */}
            <div className="relative">
              <span
                aria-hidden="true"
                className="hidden sm:block absolute -top-9 -left-2 font-serif-ed text-7xl leading-none text-[#f08b46]/25 select-none"
              >
                &ldquo;
              </span>
              <p className="font-serif-ed text-2xl sm:text-[34px] leading-[1.32] tracking-tight">
                {words.map((item, i) => {
                  const lit = clamp01(wordCursor - i);
                  const isCurrent = Math.abs(wordCursor - (i + 0.5)) < 0.75;
                  const mark = item.markIdx >= 0 ? beer.marks[item.markIdx] : null;
                  const isHighlight = mark?.style === 'highlight';
                  const isUnderline = mark?.style === 'underline';
                  const isRing = mark?.style === 'ring';

                  return (
                    <span key={i} className="inline-block mr-[0.26em] relative">
                      <span
                        className={`transition-colors duration-150 ${
                          isHighlight && lit > 0.35
                            ? 'font-display font-black uppercase tracking-tight px-1.5 py-0.5 rounded-[3px] text-[#140e0a]'
                            : isUnderline
                              ? 'italic'
                              : ''
                        }`}
                        style={{
                          backgroundColor:
                            isHighlight && lit > 0.35
                              ? `rgba(243, 148, 72, ${0.3 + lit * 0.7})`
                              : 'transparent',
                          color:
                            isHighlight && lit > 0.35
                              ? '#160f0a'
                              : isCurrent
                                ? '#ffaa5c'
                                : lit > 0.5
                                  ? '#fff5e8'
                                  : 'rgba(255, 245, 232, 0.22)',
                          textShadow: isCurrent ? '0 0 18px rgba(255, 132, 46, 0.85)' : 'none',
                          borderBottom:
                            isUnderline && lit > 0.25
                              ? '2.5px solid #f08b46'
                              : '2.5px solid transparent',
                          boxShadow:
                            isRing && lit > 0.45
                              ? '0 0 0 1.5px rgba(240, 139, 70, 0.85)'
                              : 'none',
                          borderRadius: isRing ? '999px' : undefined,
                          paddingInline: isRing && lit > 0.45 ? '6px' : undefined,
                        }}
                      >
                        {item.word}
                      </span>

                      {item.isMarkEnd && (
                        <sup
                          className="ml-0.5 text-[10px] font-mono font-bold align-super transition-opacity duration-200"
                          style={{
                            color: '#f08b46',
                            opacity: lit > 0.5 ? 1 : 0.3,
                          }}
                        >
                          0{item.markIdx + 1}
                        </sup>
                      )}
                    </span>
                  );
                })}
              </p>
            </div>

            {/* Progress Fuse Bar */}
            <div className="mt-7 mb-5 relative h-[2px] w-full max-w-md bg-white/15 rounded-full">
              <div
                className="h-full rounded-full relative"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #b8521c, #ff9d4c)',
                }}
              >
                <span
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#ffd39c]"
                  style={{ boxShadow: '0 0 12px 3px rgba(255,152,66,0.9)' }}
                />
              </div>
            </div>

            {/* Rolling Word Counter + Synced Brewer's Note */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
              <div className="flex items-baseline gap-2.5 pr-5 sm:border-r border-white/15 shrink-0">
                <span
                  data-testid="read-words-counter"
                  className="font-display font-black text-4xl leading-none text-white tabular-nums"
                >
                  {String(wordsRead).padStart(2, '0')}
                </span>
                <div className="text-[10px] font-bold tracking-[0.12em] uppercase text-white/50 leading-tight">
                  <div>/ {words.length}</div>
                  <div>WORDS READ</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-full border border-[#f08b46]/55 text-[#f08b46] text-[11px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  0{activeMarkIdx + 1}
                </span>
                <div>
                  <div className="font-serif-ed italic text-base text-[#f59c56] leading-snug">
                    {activeMark.title}
                  </div>
                  <p className="text-xs sm:text-[13px] text-white/70 leading-snug max-w-xs">
                    {activeMark.note}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="h-2" />
        </div>
      }
    />
  );
}
