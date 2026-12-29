/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useState} from 'react';
import {SidebarLayout} from './components/SidebarLayout';
import {AuthProvider, useAuth} from './context/AuthContext';
import {EcoShieldProvider} from './context/EcoShieldContext';
import {AdminLoginPage} from './pages/AdminLoginPage';
import {AdminPage} from './pages/AdminPage';
import {AnalyticsPage} from './pages/AnalyticsPage';
import {CitizenLoginPage} from './pages/CitizenLoginPage';
import {MarketplacePage} from './pages/MarketplacePage';
import {OverviewPage} from './pages/OverviewPage';
import {RecycleBinPage} from './pages/RecycleBinPage';
import {ReportWastePage} from './pages/ReportWastePage';
import {RewardsPage} from './pages/RewardsPage';
import {RiskMapPage} from './pages/RiskMapPage';
import {ScannerPage} from './pages/ScannerPage';
import {SettingsPage} from './pages/SettingsPage';
import type {NavPage} from './types';

function EcoShieldShell() {
  const {user} = useAuth();
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [portalView, setPortalView] = useState<'citizen' | 'admin'>('citizen');
  const [showAdminGate, setShowAdminGate] = useState(false);

  // Separate login pages when signed out
  if (!user) {
    if (portalView === 'admin') {
      return (
        <AdminLoginPage
          onSwitchToCitizen={() => setPortalView('citizen')}
          onSuccess={() => {
            setShowAdminGate(false);
            setActivePage('admin');
          }}
        />
      );
    }

    return (
      <CitizenLoginPage
        onSwitchToAdmin={() => setPortalView('admin')}
        onSuccess={() => {
          setShowAdminGate(false);
          setActivePage('overview');
        }}
      />
    );
  }

  // Dedicated Admin Login Gate when a signed-in citizen requests Admin Dashboard
  if (showAdminGate && user.role !== 'admin') {
    return (
      <AdminLoginPage
        returnLabel="Citizen Dashboard"
        onSwitchToCitizen={() => setShowAdminGate(false)}
        onSuccess={() => {
          setShowAdminGate(false);
          setActivePage('admin');
        }}
      />
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage onNavigate={setActivePage} />;
      case 'scanner':
        return <ScannerPage onNavigate={setActivePage} />;
      case 'report':
        return <ReportWastePage onNavigate={setActivePage} />;
      case 'risk-map':
        return <RiskMapPage onNavigate={setActivePage} />;
      case 'admin':
        if (user.role !== 'admin') {
          return (
            <AdminLoginPage
              returnLabel="Citizen Dashboard"
              onSwitchToCitizen={() => setActivePage('overview')}
              onSuccess={() => setActivePage('admin')}
            />
          );
        }
        return <AdminPage />;
      case 'marketplace':
        return <MarketplacePage />;
      case 'rewards':
        return <RewardsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'recycle-bin':
        return <RecycleBinPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <OverviewPage onNavigate={setActivePage} />;
    }
  };

  return (
    <SidebarLayout
      activePage={activePage}
      onNavigate={setActivePage}
      onOpenAdminLogin={() => setShowAdminGate(true)}
    >
      {renderPage()}
    </SidebarLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <EcoShieldProvider>
        <EcoShieldShell />
      </EcoShieldProvider>
    </AuthProvider>
  );
}
