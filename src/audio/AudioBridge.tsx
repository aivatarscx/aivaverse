import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import {
  chime, setMusicVolume, setSoundtrack, setVoiceVolume, speak, unlock,
} from './engine';

/**
 * Subscribes to the store and drives the audio engine. Mounted once at the app
 * root. Keeping this in a component (rather than inside the store) means the
 * simulation stays pure and the audio graph is never created during SSR or in a
 * browser that refuses Web Audio.
 */
export function AudioBridge() {  const soundOn = useStore((s) => s.soundOn);
  const voiceOn = useStore((s) => s.voiceOn);
  const musicVolume = useStore((s) => s.musicVolume);
  const voiceVolume = useStore((s) => s.voiceVolume);
  const conversation = useStore((s) => s.conversation);
  const achievements = useStore((s) => s.achievements);
  const lastSpoken = useRef<string>('');
  const achCount = useRef(0);

  // Music follows the master sound toggle. `soundOn` is only ever flipped by a
  // real click, which is exactly the gesture browsers require to start audio.
  useEffect(() => {
    if (soundOn) {
      unlock().then((ok) => { if (ok) setSoundtrack(true); });
    } else {
      setSoundtrack(false);
    }
  }, [soundOn]);

  useEffect(() => setMusicVolume(musicVolume), [musicVolume]);
  useEffect(() => setVoiceVolume(voiceVolume), [voiceVolume]);

  // A little flourish when an achievement unlocks.
  useEffect(() => {
    const n = Object.keys(achievements).length;
    if (n > achCount.current) chime('achievement');
    achCount.current = n;
  }, [achievements]);

  // Speak each new line exactly once. The conversation object is replaced on
  // every push, so comparing the last line's identity catches each addition.
  useEffect(() => {
    if (!conversation || !voiceOn) return;
    const lines = conversation.lines;
    if (!lines.length) return;
    const last = lines[lines.length - 1];
    const key = `${conversation.id}:${lines.length}:${last.agentId}:${last.text}`;
    if (key === lastSpoken.current) return;
    lastSpoken.current = key;
    if (last.kind === 'typing') return;
    speak(last.agentId, last.text);
  }, [conversation, voiceOn]);

  return null;
}

