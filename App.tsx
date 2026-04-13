import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { BrandLockup } from './components/common/Brand';
import { PassengerFlow } from './components/passenger/PassengerFlow';
import { OwnerDashboard } from './components/owner/OwnerDashboard';

const LadakhConnectApp = () => {
  const { sessionReady, user } = useApp();

  if (!sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] px-6 text-white">
        <div className="max-w-sm text-center">
          <div className="flex justify-center">
            <BrandLockup centered showCaption size="md" />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return user.role === 'passenger' ? <PassengerFlow /> : <OwnerDashboard />;
};

export default function App() {
  return (
    <AppProvider>
      <LadakhConnectApp />
    </AppProvider>
  );
}
