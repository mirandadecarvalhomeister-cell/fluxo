import React from 'react';
import { useApp } from './store/AppContext';
import Auth from './components/Auth';
import GuestGate from './components/GuestGate';
import IconSprite from './components/Icon';
import ModalHost from './components/ModalHost';
import ClipsViewer from './components/ClipsViewer';
import ResetPassword from './components/ResetPassword';
import Shell from './components/Shell';
import Toast from './components/Toast';
import { preloadEmojiAnimations } from './lib/animatedEmoji';

const RankZero=React.lazy(()=>import('./games/rankzero/RankZero'));
export default function App() {
  const [hash,setHash]=React.useState(location.hash);
  React.useEffect(()=>{const sync=()=>setHash(location.hash);window.addEventListener('hashchange',sync);return ()=>window.removeEventListener('hashchange',sync)},[]);

  const { data, ready, recovery, guest } = useApp();

  React.useEffect(() => { preloadEmojiAnimations(); }, []);

  return (
    <>
      <IconSprite />
      {!ready ? (
        <div className="boot" role="status" aria-live="polite" aria-label="Carregando">
          <div className="boot-orbs" aria-hidden="true">
            <span className="boot-orb" />
            <span className="boot-orb" />
            <span className="boot-orb" />
          </div>
          <p className="boot-label">carregando</p>
        </div>
      ) : recovery ? (
        <ResetPassword />
      ) : /^#jogos\/rank-zero(?:\/|$)/.test(hash) ? (
        <React.Suspense fallback={<div role="status">Abrindo o Vale…</div>}><RankZero hash={hash}/></React.Suspense>
      ) : data ? (
        <>
          <Shell />
          <ModalHost />
          <ClipsViewer />
          {guest ? <GuestGate /> : null}
        </>
      ) : (
        <Auth />
      )}
      <Toast />
    </>
  );
}
