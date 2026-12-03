/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AdminVerifyView } from './components/AdminVerifyView';
import { BedspaceFinderView } from './components/BedspaceFinderView';
import { Header } from './components/Header';
import { LandlordConsoleView } from './components/LandlordConsoleView';
import { RegisterModal } from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { BedspaceProvider, useBedspace } from './context/BedspaceContext';

function AppShell() {
  const { activeScreen } = useBedspace();
  const [registerOpen, setRegisterOpen] = useState(false);

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[240px_1fr] bg-light-surface text-light-on-surface">
      <Sidebar />

      <div className="flex flex-col min-h-screen min-w-0">
        <Header onOpenRegister={() => setRegisterOpen(true)} />

        <main className="flex-1">
          {activeScreen === 'finder' && <BedspaceFinderView />}
          {activeScreen === 'landlord' && <LandlordConsoleView />}
          {activeScreen === 'admin' && <AdminVerifyView />}
        </main>
      </div>

      <RegisterModal open={registerOpen} onClose={() => setRegisterOpen(false)} />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <BedspaceProvider>
      <AppShell />
    </BedspaceProvider>
  );
}
