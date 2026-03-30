'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

const CRM_PROVIDERS = [
  { id: 'SERVICETITAN', name: 'ServiceTitan', description: 'HVAC, Plumbing, Electrical', logo: 'ST' },
  { id: 'HOUSECALLPRO', name: 'Housecall Pro', description: 'General Home Services', logo: 'HCP' },
  { id: 'JOBBER', name: 'Jobber', description: 'General Home Services', logo: 'JB' },
  { id: 'JOBNIMBUS', name: 'JobNimbus', description: 'Roofing, Restoration', logo: 'JN' },
  { id: 'ACCULYNX', name: 'AccuLynx', description: 'Roofing, Exteriors', logo: 'AL' },
  { id: 'LEAP', name: 'Leap', description: 'Roofing, Windows, Siding', logo: 'LP' },
  { id: 'SERA', name: 'Sera', description: 'HVAC, Plumbing, Electrical', logo: 'SR' },
  { id: 'IMPROVEIT360', name: 'improveit 360', description: 'Home Improvement', logo: 'i360' },
  { id: 'JOBTREAD', name: 'JobTread', description: 'Construction', logo: 'JT' },
  { id: 'SALESRABBIT', name: 'SalesRabbit', description: 'Door-to-door Sales', logo: 'SR' },
  { id: 'SERVICE_FUSION', name: 'Service Fusion', description: 'Field Service', logo: 'SF' },
  { id: 'SERVICE_BRIDGE', name: 'Service Bridge', description: 'Field Service', logo: 'SB' },
];

interface Integration {
  id: string;
  provider: string;
  syncEnabled: boolean;
  lastSyncAt: string;
  lastSyncStatus: string;
}

export default function IntegrationsPage() {
  const [connected, setConnected] = useState<Integration[]>([]);

  useEffect(() => {
    api.getIntegrations().then((data) => setConnected(data as Integration[])).catch(console.error);
  }, []);

  const connectedProviders = new Set(connected.map((i) => i.provider));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Integrations</h1>
        <p className="text-gray-500">Connect your CRM for two-way sync</p>
      </div>

      {connected.length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Connected</h2>
          <div className="grid gap-4">
            {connected.map((integration) => {
              const provider = CRM_PROVIDERS.find((p) => p.id === integration.provider);
              return (
                <div key={integration.id} className="bg-white rounded-xl shadow-sm border border-green-200 p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center text-green-700 font-bold text-sm">
                      {provider?.logo}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{provider?.name ?? integration.provider}</p>
                      <p className="text-sm text-gray-500">
                        Last sync: {integration.lastSyncAt ? new Date(integration.lastSyncAt).toLocaleString() : 'Never'}
                        {integration.lastSyncStatus && ` — ${integration.lastSyncStatus}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => api.syncIntegration(integration.id)}
                      className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                    >
                      Sync Now
                    </button>
                    <span className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded-full">Connected</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <h2 className="text-lg font-semibold text-gray-900 mb-4">Available Integrations</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {CRM_PROVIDERS.filter((p) => !connectedProviders.has(p.id)).map((provider) => (
          <div key={provider.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-gray-600 font-bold text-xs">
                {provider.logo}
              </div>
              <div>
                <p className="font-medium text-gray-900 text-sm">{provider.name}</p>
                <p className="text-xs text-gray-500">{provider.description}</p>
              </div>
            </div>
            <button className="px-3 py-1.5 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700">
              Connect
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
