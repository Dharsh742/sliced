import { useState } from 'react';
import { Routes, Route, Link, useNavigate } from 'react-router-dom';
import Intro from './components/Intro.jsx';
import Home from './pages/Home.jsx';
import TripPage from './pages/TripPage.jsx';
import JoinTrip from './pages/JoinTrip.jsx';

export default function App() {
  // Play the opening animation once per browser session
  const [showIntro, setShowIntro] = useState(() => !sessionStorage.getItem('sliced-intro-seen'));

  const navigate = useNavigate();

  // Called when the intro finishes. If the user pressed "Start a trip",
  // go to the home page and put the cursor in the trip name box.
  function finishIntro(startTrip) {
    sessionStorage.setItem('sliced-intro-seen', '1');
    setShowIntro(false);
    if (startTrip) {
      navigate('/');
      setTimeout(() => document.getElementById('trip-name')?.focus(), 50);
    }
  }

  return (
    <>
      {showIntro && <Intro onDone={finishIntro} />}
      <header className="topbar">
        <Link to="/" className="brand">
          Sliced<span className="brand-dot">.</span>
        </Link>
        <button className="link-btn" onClick={() => setShowIntro(true)} title="Replay intro">
          Replay intro
        </button>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/trip/:id" element={<TripPage />} />
          <Route path="/join/:id/:code" element={<JoinTrip />} />
          <Route path="*" element={<p className="muted">Page not found. <Link to="/">Go home</Link></p>} />
        </Routes>
      </main>
      <footer className="footer">SLICED#0001 · built for CodeChef VIT Chennai · group chat fights: ∞ → 0</footer>
    </>
  );
}
