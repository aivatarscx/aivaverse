import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../state/store';
import { INTEREST_COLORS, INTEREST_ICONS } from '../data';
import { REL_LEVELS, relLevel } from '../state/sim';

export function AgentOrb({ color, accent, size = 54, children }: { color: string; accent: string; size?: number; children?: React.ReactNode }) {
  return (
    <div
      className="agent-orb"
      style={{ width: size, height: size, background: `linear-gradient(150deg, ${color}, ${accent})`, fontSize: size * 0.45 }}
    >
      {children ?? '🤖'}
    </div>
  );
}

export function InterestChip({ name, small }: { name: string; small?: boolean }) {
  const c = INTEREST_COLORS[name] || '#8B7CFF';
  return (
    <span
      className="pill"
      style={{ borderColor: c + '66', background: c + '18', color: '#3D4560', fontSize: small ? 10.5 : 11.5, padding: small ? '3px 8px' : undefined }}
    >
      <span>{INTEREST_ICONS[name] || '✨'}</span>
      {name}
    </span>
  );
}

export function FriendMeter({ score, height = 9 }: { score: number; height?: number }) {
  const lvl = relLevel(score);
  return (
    <div>
      <div className="meter" style={{ height }}>
        <motion.i
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.8, ease: [0.2, 1, 0.4, 1] }}
          style={{ background: `linear-gradient(90deg, ${lvl.color}AA, ${lvl.color})` }}
        />
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children, width }: { title: string; onClose: () => void; children: React.ReactNode; width?: number }) {
  // Escape closes the dialog — handy when driving the demo from the keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      className="overlay"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <motion.div
        className="sheet"
        style={{ width: width ? `min(${width}px, 96vw)` : undefined }}
        initial={{ scale: 0.94, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, y: 10, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="close-x" onClick={(e) => { e.stopPropagation(); onClose(); }}>✕</button>
        </div>
        <div className="sheet-body">{children}</div>
      </motion.div>
    </motion.div>
  );
}

export function ToastHost() {
  const t = useStore((s) => s.showToast);
  const toneColor: Record<string, string> = {
    friend: '#FF9EC7', opportunity: '#FFD86B', community: '#8FD8F5', achievement: '#C08CFF', system: '#B9C4D8',
  };
  return (
    <AnimatePresence>
      {t && (
        <motion.div
          key={t.id}
          className="toast"
          style={{ borderColor: toneColor[t.tone] || '#FFD86B' }}
          initial={{ y: -30, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -20, opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        >
          <span style={{ fontSize: 22 }}>{t.icon}</span>
          <span>{t.text}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Confetti({ show }: { show: boolean }) {
  const pieces = React.useMemo(
    () => Array.from({ length: 26 }, (_, i) => ({
      id: i, x: Math.random() * 100, delay: Math.random() * 0.3,
      c: ['#FF9EC7', '#FFD86B', '#8FD8F5', '#C08CFF', '#7BD88F'][i % 5],
      r: Math.random() * 360,
    })),
    [show]
  );
  if (!show) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 90, overflow: 'hidden' }}>
      {pieces.map((p) => (
        <motion.i
          key={p.id}
          style={{ position: 'absolute', top: '45%', left: `${p.x}%`, width: 9, height: 13, borderRadius: 3, background: p.c, rotate: p.r }}
          initial={{ y: 0, opacity: 1, scale: 1 }}
          animate={{ y: -220 - Math.random() * 160, x: (Math.random() - 0.5) * 220, opacity: 0, rotate: p.r + 360 }}
          transition={{ duration: 1.4 + Math.random() * 0.6, delay: p.delay, ease: 'easeOut' }}
        />
      ))}
    </div>
  );
}

export { REL_LEVELS, relLevel };
