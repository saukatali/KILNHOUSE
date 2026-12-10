import { ReactNode } from 'react';

interface StageProps {
  id: string;
  heightClass: string;
  back?: ReactNode;
  front?: ReactNode;
  className?: string;
}

/**
 * Tall scroll stage with a sticky 100svh "back" panel (z-10, behind WebGL)
 * and a sticky 100svh "front" panel (z-30, in front of WebGL).
 */
export function Stage({ id, heightClass, back, front, className = '' }: StageProps) {
  return (
    <section id={id} className={`relative w-full ${heightClass} ${className}`}>
      {back && (
        <div className="sticky top-0 h-[100svh] w-full z-10 overflow-hidden pointer-events-none">
          {back}
        </div>
      )}
      {front && (
        <div
          className={`sticky top-0 h-[100svh] w-full z-30 overflow-hidden pointer-events-none ${
            back ? '-mt-[100svh]' : ''
          }`}
        >
          {front}
        </div>
      )}
    </section>
  );
}
