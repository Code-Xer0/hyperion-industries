import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Pause, Play, X } from 'lucide-react';
import { getCityAmbientProfile, cityMotionManifest } from '../data/cityNavigation';

const films = {
  desktop: ['Tal.OS Desktop', '48', 'Operator Red Mono on a live Linux desktop. Redaction mode replaces private notifications.'],
  cerberus: ['Cerberus Edge', '28', 'A live Pi touchscreen and its web portal. Network names, account details and findings are hidden.'],
  sensors: ['Pandora Sensor Platform', '24', 'Workstation readings from the Reactor, graphics, memory and processor views.'],
  chronos: ['CHR0N.OS', '25', 'Version 0.2.4 running locally with public studio files. Follow the archive from the index to the constellation.'],
  mnemos: ['Mnem.OS', '24', 'Operator 24 running in a separate workspace with starter records.'],
  reel: ['On the bench', '17', 'Tal.OS Desktop, Pandora Sensor Platform, CHR0N.OS and Mnem.OS.'],
};

export function Film({ id, children }) {
  const modal = useRef(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [title, duration, description] = films[id];
  return (
    <>
      <button
        type="button"
        className="hi-film"
        onClick={() => {
          setFailed(false);
          setOpen(true);
          modal.current.showModal();
        }}
        aria-label={(children || 'Watch film') + ' 0:' + duration + ' · ' + title}
      >
        <Play size={16} fill="currentColor" /> {children || 'Watch film'} <span>0:{duration}</span>
      </button>
      <dialog
        className="screening"
        ref={modal}
        aria-label={title}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === modal.current) modal.current.close();
        }}
      >
        {open && (
          <div>
            <header>
              {title}
              <button type="button" aria-label="Close film" onClick={() => modal.current.close()}>
                <X />
              </button>
            </header>
            {failed ? (
              <p>
                Playback unavailable. <a href={'/assets/screening/' + id + '.mp4'}>Open the film directly</a>
              </p>
            ) : (
              <video
                controls
                playsInline
                autoPlay
                src={'/assets/screening/' + id + '.mp4'}
                onError={() => setFailed(true)}
              />
            )}
            <p>{description} Music only.</p>
          </div>
        )}
      </dialog>
    </>
  );
}

function Entrance({ district }) {
  const [done, finish] = useState(false);
  useEffect(() => {
    const end = () => finish(true);
    const timer = setTimeout(end, 1250);
    function escape(e) {
      if (e.key === 'Escape' || e.key === 'Tab') end();
    }
    window.addEventListener('keydown', escape);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  if (done) return null;
  return (
    <div className="city-arrival">
      <span>{district === 'gate' ? 'Hyperion Industries' : district}</span>
      <button type="button" onClick={() => finish(true)}>
        Skip <X size={14} />
      </button>
    </div>
  );
}

function Backdrop({ district, home }) {
  const { src, poster } = cityMotionManifest.assets[district];
  const bg = useRef(null);
  const [paused, setPaused] = useState(() => sessionStorage.getItem('hi_pause_motion') === '1');
  const [loaded, setLoaded] = useState(paused);
  useEffect(() => {
    const video = bg.current;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let player = [...document.querySelectorAll('video')].find((el) => el !== video && !el.paused);
    let score;
    function sync() {
      if (
        paused ||
        document.hidden ||
        motion.matches ||
        navigator.connection?.saveData ||
        (player && player.isConnected && !player.paused) ||
        (home && window.scrollY > innerHeight)
      ) {
        video.pause();
      } else if (video.paused) {
        if (!video.src) video.src = src;
        video.play().catch(() => {});
      }
    }
    function play(e) {
      if (!(e.target instanceof HTMLMediaElement) || e.target === video) return;
      if (e.target instanceof HTMLAudioElement) {
        if (player && !player.muted) player.pause();
        return;
      }
      if (player !== e.target) player?.pause();
      player = e.target;
      if (!player.muted) {
        score = [...document.querySelectorAll('audio')].find((audio) => !audio.paused);
        score?.pause();
      }
      sync();
    }
    function stopped() {
      if (player && (!player.isConnected || player.paused)) {
        player = null;
        if (score?.isConnected) score.play().catch(() => {});
        score = null;
        sync();
      }
    }
    const removed = new MutationObserver(stopped);
    removed.observe(document.body, { subtree: true, childList: true });
    const listeners = [
      [document, 'play', play],
      [document, 'pause', stopped],
      [document, 'visibilitychange', sync],
      [window, 'scroll', sync],
      [motion, 'change', sync],
      [navigator.connection, 'change', sync],
    ];
    listeners.forEach(([obj, name, fn]) => obj?.addEventListener(name, fn, true));
    const timer = setTimeout(sync, 180);
    return () => {
      clearTimeout(timer);
      listeners.forEach(([obj, name, fn]) => obj?.removeEventListener(name, fn, true));
      video.pause();
      removed.disconnect();
    };
  }, [src, paused, home]);
  return (
    <>
      <video
        className="city-weather"
        ref={bg}
        muted
        playsInline
        loop
        preload="none"
        poster={poster}
        onPlaying={() => setLoaded(true)}
        aria-hidden="true"
      />
      {loaded && (
        <button
          className="city-pause"
          type="button"
          aria-label={paused ? 'Resume background' : 'Pause background'}
          onClick={() => {
            sessionStorage.setItem('hi_pause_motion', paused ? '0' : '1');
            setPaused(!paused);
          }}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      )}
    </>
  );
}

export default function Cinema({ children }) {
  const { pathname, search } = useLocation();
  const district = getCityAmbientProfile(pathname).id;
  const frozen = /^\/founders\/victor-amani\/?$/i.test(pathname);
  const workflow =
    /(^\/(account|intake|editor|dev\/|card-studio\/design|store\/configure)|\/configurator)/.test(pathname) ||
    /checkout|payment|return|resume/.test(search);
  useEffect(() => {
    document.documentElement.classList.remove('home-entry');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  if (frozen) return children;
  const reduced =
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    navigator.connection?.saveData ||
    sessionStorage.getItem('hi_pause_motion') === '1';
  return (
    <div className={'hi-city district-' + district + (pathname === '/' ? ' city-home' : '')}>
      {!workflow && <Backdrop key={district} district={district} home={pathname === '/'} />}
      {!workflow && !reduced && <Entrance key={district} district={district} />}
      {children}
    </div>
  );
}

export function CityFooter() {
  return (
    <footer className="studio-footer">
      <Link to="/" className="studio-signature">
        <img src="/assets/city/hyperion-mark.svg" alt="" />
        Hyperion Industries
      </Link>
      <div>
        <Link to="/systems">Products</Link>
        <Link to="/store">Store</Link>
        <Link to="/services">Services</Link>
        <Link to="/account">Account</Link>
      </div>
      <div>
        <Link to="/gallery">Gallery</Link>
        <Link to="/build-archive">Build archive</Link>
        <Link to="/dev-diary">Dev diary</Link>
        <Link to="/founders">Founders</Link>
      </div>
      <div>
        <Link to="/contact">Contact</Link>
        <Link to="/intake">Start a project</Link>
        <Link to="/newsletter">Newsletter</Link>
        <Link to="/mcp">MCP</Link>
      </div>
    </footer>
  );
}
