'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface DashboardStats {
  totalContacts: number;
  newContacts30d: number;
  totalAppointments30d: number;
  completedAppointments30d: number;
  appointmentCompletionRate: string;
  messagesSent30d: number;
  activeWorkflows: number;
  activeCampaigns: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    api.getDashboard().then((data) => setStats(data as DashboardStats)).catch(console.error);
  }, []);

  const cards = stats ? [
    { label: 'Total Contacts', value: stats.totalContacts, change: `+${stats.newContacts30d} this month` },
    { label: 'Appointments (30d)', value: stats.totalAppointments30d, change: `${stats.appointmentCompletionRate}% completion` },
    { label: 'Messages Sent (30d)', value: stats.messagesSent30d, change: 'SMS + Email' },
    { label: 'Active Workflows', value: stats.activeWorkflows, change: `${stats.activeCampaigns} campaigns` },
  ] : [];

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Your automation command center</p>
      </div>

      {stats ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {cards.map((card) => (
            <div key={card.label} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <p className="text-sm font-medium text-gray-500">{card.label}</p>
              <p className="text-3xl font-bold text-gray-900 mt-2">{card.value.toLocaleString()}</p>
              <p className="text-sm text-gray-400 mt-1">{card.change}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-24 mb-3" />
              <div className="h-8 bg-gray-200 rounded w-16 mb-2" />
              <div className="h-3 bg-gray-200 rounded w-32" />
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <a href="/contacts" className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <span className="text-2xl mr-3">👥</span>
              <div>
                <p className="font-medium text-gray-900">Add Contact</p>
                <p className="text-sm text-gray-500">Create a new lead or customer</p>
              </div>
            </a>
            <a href="/workflows" className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <span className="text-2xl mr-3">⚙️</span>
              <div>
                <p className="font-medium text-gray-900">Create Workflow</p>
                <p className="text-sm text-gray-500">Build an automation sequence</p>
              </div>
            </a>
            <a href="/campaigns" className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <span className="text-2xl mr-3">📢</span>
              <div>
                <p className="font-medium text-gray-900">Launch Campaign</p>
                <p className="text-sm text-gray-500">Start a nurture or reactivation campaign</p>
              </div>
            </a>
            <a href="/integrations" className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors">
              <span className="text-2xl mr-3">🔌</span>
              <div>
                <p className="font-medium text-gray-900">Connect CRM</p>
                <p className="text-sm text-gray-500">Sync with ServiceTitan, HCP, Jobber, and more</p>
              </div>
            </a>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Getting Started</h2>
          <div className="space-y-4">
            <div className="flex items-start">
              <span className="flex-shrink-0 w-8 h-8 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-bold">1</span>
              <div className="ml-3">
                <p className="font-medium text-gray-900">Connect your CRM</p>
                <p className="text-sm text-gray-500">Sync contacts from ServiceTitan, Housecall Pro, Jobber, or others</p>
              </div>
            </div>
            <div className="flex items-start">
              <span className="flex-shrink-0 w-8 h-8 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-bold">2</span>
              <div className="ml-3">
                <p className="font-medium text-gray-900">Set up your pipeline</p>
                <p className="text-sm text-gray-500">Customize stages to match your sales process</p>
              </div>
            </div>
            <div className="flex items-start">
              <span className="flex-shrink-0 w-8 h-8 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-bold">3</span>
              <div className="ml-3">
                <p className="font-medium text-gray-900">Build your first workflow</p>
                <p className="text-sm text-gray-500">Automate lead follow-up, appointment reminders, and nurture sequences</p>
              </div>
            </div>
            <div className="flex items-start">
              <span className="flex-shrink-0 w-8 h-8 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-sm font-bold">4</span>
              <div className="ml-3">
                <p className="font-medium text-gray-900">Enable Voice AI</p>
                <p className="text-sm text-gray-500">Let AI answer calls, qualify leads, and book appointments 24/7</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
