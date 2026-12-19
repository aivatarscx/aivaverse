/**
 * Dev harness: mounts only the voice call sheet, without the 3D world.
 * Because of this file the voice feature can be exercised (and screenshotted)
 * on machines with no WebGL — the conversation itself does not need a renderer.
 * Load with ?voice-harness after `npm run dev`.
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import { useStore } from '../state/store';
import { TalkModal } from '../ui/VoiceTalk';
import '../styles.css';

useStore.getState().enterWorld({ demo: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <div style={{ minHeight: '100vh', background: '#A7E39B' }}>
      <TalkModal onClose={() => {}} />
    </div>
  </React.StrictMode>,
);
