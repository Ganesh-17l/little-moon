import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import BottomNav from './BottomNav';

const Layout = () => {
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <div className="app-layout">
      {/* Subtle Sky-Blue Optical Background Washes (c5 & white) */}
      <div className="app-ambient-backdrop" aria-hidden="true">
        <div className="app-ambient-orb-top" />
        <div className="app-ambient-orb-mid" />
        <div className="app-ambient-orb-bottom" />
      </div>

      {/* Centered Container */}
      <div className={`app-container ${isHome ? 'app-container--full' : ''}`}>
        <main
          style={{
            minHeight: '100vh',
            paddingBottom: isHome ? '0px' : '92px',
            position: 'relative',
          }}
        >
          <Outlet />
        </main>
        {/* Only show bottom nav on secondary subpages, never on main chat */}
        {!isHome && <BottomNav />}
      </div>
    </div>
  );
};

export default Layout;
