/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AppShell } from './components/AppShell';
import { DashboardView } from './modules/DashboardView';
import { BankingModule } from './modules/BankingModule';
import { EducationModule } from './modules/EducationModule';
import { ClerkModule } from './modules/ClerkModule';
import { CorporateModule } from './modules/CorporateModule';
import { FinanceModule } from './modules/FinanceModule';
import { ShopModule } from './modules/ShopModule';
import { RealEstateModule } from './modules/RealEstateModule';
import { RevenueModule } from './modules/RevenueModule';
import { AuditModule } from './modules/AuditModule';
import { DocumentsModule } from './modules/DocumentsModule';
import { AIStudioModule } from './modules/AIStudioModule';
import { AssistantModule } from './modules/AssistantModule';
import { VerificationModule } from './modules/VerificationModule';
import { WorkflowsModule } from './modules/WorkflowsModule';
import { InnovationLabModule } from './modules/InnovationLabModule';
import { ProvidersModule } from './modules/ProvidersModule';
import { AdminModule } from './modules/AdminModule';
import { SettingsModule } from './modules/SettingsModule';
import { AboutModule } from './modules/AboutModule';

const WorkspaceRouter: React.FC = () => {
  const { activeModule, authReady } = useWorkspace();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] text-slate-500 text-sm">
        Loading workspace...
      </div>
    );
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'banking':
        return <BankingModule />;
      case 'education':
        return <EducationModule />;
      case 'clerk':
        return <ClerkModule />;
      case 'corporate':
        return <CorporateModule />;
      case 'finance':
        return <FinanceModule />;
      case 'shop':
        return <ShopModule />;
      case 'realestate':
        return <RealEstateModule />;
      case 'revenue':
        return <RevenueModule />;
      case 'audit':
        return <AuditModule />;
      case 'documents':
        return <DocumentsModule />;
      case 'ai-studio':
        return <AIStudioModule />;
      case 'assistant':
        return <AssistantModule />;
      case 'verify':
        return <VerificationModule />;
      case 'workflows':
        return <WorkflowsModule />;
      case 'lab':
        return <InnovationLabModule />;
      case 'providers':
        return <ProvidersModule />;
      case 'admin':
        return <AdminModule />;
      case 'settings':
        return <SettingsModule />;
      case 'about':
        return <AboutModule />;
      case 'dashboard':
      default:
        return <DashboardView />;
    }
  };

  return <AppShell>{renderModule()}</AppShell>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <WorkspaceRouter />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
