import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Scene } from './world/Scene';
import { useStore } from './state/store';
import { Welcome } from './ui/Welcome';
import { Onboarding } from './ui/Onboarding';
import { TopBar, LeftPanel, RightPanel, Dock, Minimap, GuidedBanner } from './ui/Hud';
import {
  NotificationsModal, AgentModal, FriendsModal, CommunitiesModal, MissionsModal,
  ReportsModal, TalkModal, SettingsModal, DemoModal,
} from './ui/Modals';
import { ToastHost, Confetti } from './ui/shared';
import { BubbleOverlay } from './world/BubbleOverlay';
import { AudioBridge } from './audio/AudioBridge';

function WorldView() {
  const [modal, setModal] = useState<string | null>(null);
  const selectedId = useStore((s) => s.selectedId);
  const selectAgent = useStore((s) => s.selectAgent);
  const startGuided = useStore((s) => s.startGuided);
  const resetDemo = useStore((s) => s.resetDemo);
  const [confetti, setConfetti] = useState(false);
  const achievements = useStore((s) => s.achievements);
  const notifCount = useStore((s) => s.notifications.length);

  // Opening a profile happens in two ways: clicking a 3D agent, or the
  // "Profile" button inside another sheet. Both just set selectedId, so the
  // sheet is opened from here. Clearing the selection closes it again.
  useEffect(() => {
    if (selectedId) setModal('agent');
    else setModal((m) => (m === 'agent' ? null : m));
  }, [selectedId]);

  // The guided tour asks for a specific sheet (reports at scene 9, the
  // notification with the Approve button at scene 10). Open it when asked.
  const guideSheet = useStore((s) => s.guideSheet);
  const clearGuideSheet = useStore((s) => s.clearGuideSheet);
  useEffect(() => {
    if (guideSheet) setModal(guideSheet);
  }, [guideSheet]);

  // confetti when achievements unlock
  const achCount = Object.keys(achievements).length;
  useEffect(() => {
    if (achCount > 0) {
      setConfetti(true);
      const id = setTimeout(() => setConfetti(false), 2200);
      return () => clearTimeout(id);
    }
  }, [achCount]);

  // auto-open notification on new discovery
  const prevNotifs = useStore((s) => s.notifications[0]?.id);
  useEffect(() => {
    if (notifCount > 1 && !useStore.getState().guided) {
      // subtle: do not hijack; toast already shows
    }
  }, [prevNotifs]);

  const close = () => { setModal(null); selectAgent(null); clearGuideSheet(); };

  return (
    <div className="world-shell">
      <div className="world-canvas">
        <Scene />
      </div>
      <BubbleOverlay />      <div className="hud">
        <TopBar onOpen={setModal} />
        <GuidedBanner />
        <LeftPanel onOpen={setModal} />
        <RightPanel onOpen={setModal} />
        <Dock onOpen={setModal} />
        <Minimap onOpen={setModal} />

        {/* demo controls */}
        <div style={{ position: 'absolute', left: 14, bottom: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button className="btn ghost sm" style={{ boxShadow: 'var(--shadow-sm)' }} onClick={() => setModal('demo')}>🎬 Demo</button>
          <button className="btn ghost sm" style={{ boxShadow: 'var(--shadow-sm)' }} onClick={startGuided}>▶ Guided tour</button>
          <button className="btn ghost sm" style={{ boxShadow: 'var(--shadow-sm)' }} onClick={resetDemo}>🔄 Reset</button>
        </div>
      </div>

      <ToastHost />
      <Confetti show={confetti} />

      <AnimatePresence mode="wait">
        {modal === 'notifications' && <NotificationsModal key="notifications" onClose={close} />}
        {modal === 'agent' && <AgentModal key="agent" agentId={selectedId || 'nikkie'} onClose={close} />}
        {modal === 'friends' && <FriendsModal key="friends" onClose={close} />}
        {modal === 'communities' && <CommunitiesModal key="communities" onClose={close} />}
        {modal === 'missions' && <MissionsModal key="missions" onClose={close} />}
        {modal === 'reports' && <ReportsModal key="reports" onClose={close} />}
        {modal === 'talk' && <TalkModal key="talk" onClose={close} />}
        {modal === 'settings' && <SettingsModal key="settings" onClose={close} />}
        {modal === 'demo' && <DemoModal key="demo" onClose={close} />}
        {modal === 'profile' && <SettingsModal key="profile" onClose={close} />}
        {modal === 'focus' && <FocusHint key="focus" onClose={close} />}
      </AnimatePresence>
    </div>
  );
}

function FocusHint({ onClose }: { onClose: () => void }) {
  return (
    <div style={{ position: 'absolute', bottom: 96, left: '50%', transform: 'translateX(-50%)' }} onClick={onClose}>
      <div className="pill" style={{ background: 'rgba(255,255,255,0.95)', padding: '8px 16px', fontSize: 12 }}>
        👀 Camera is following your agent — drag to orbit, scroll to zoom
      </div>
    </div>
  );
}

export default function App() {
  const screen = useStore((s) => s.screen);
  return (
    <>
      <AudioBridge />
      {screen === 'welcome' && <Welcome />}
      {screen === 'onboarding' && <Onboarding />}
      {screen === 'world' && <WorldView />}
    </>
  );
}
