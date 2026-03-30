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

interface LeadSource {
  source: string;
  count: number;
}

interface PipelineFunnel {
  pipeline: string;
  stages: Array<{ name: string; count: number; color: string }>;
}

export default function AnalyticsPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [funnels, setFunnels] = useState<PipelineFunnel[]>([]);

  useEffect(() => {
    Promise.all([
      api.getDashboard(),
      api.getLeadSources(),
      api.getPipelineFunnel(),
    ]).then(([dashData, srcData, funnelData]) => {
      setStats(dashData as DashboardStats);
      setSources(srcData as LeadSource[]);
      setFunnels(funnelData as PipelineFunnel[]);
    }).catch(console.error);
  }, []);

  const totalLeads = sources.reduce((sum, s) => sum + s.count, 0);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-gray-500">Track your performance and ROI</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lead Sources */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Lead Sources</h2>
          <div className="space-y-3">
            {sources.map((source) => (
              <div key={source.source} className="flex items-center justify-between">
                <span className="text-sm text-gray-700 capitalize">{source.source.replace(/_/g, ' ')}</span>
                <div className="flex items-center gap-3">
                  <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-500 rounded-full"
                      style={{ width: `${totalLeads > 0 ? (source.count / totalLeads * 100) : 0}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium text-gray-900 w-8 text-right">{source.count}</span>
                </div>
              </div>
            ))}
            {sources.length === 0 && <p className="text-sm text-gray-400">No data yet</p>}
          </div>
        </div>

        {/* Pipeline Funnel */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Pipeline Funnel</h2>
          {funnels.map((funnel) => (
            <div key={funnel.pipeline}>
              <p className="text-sm font-medium text-gray-700 mb-3">{funnel.pipeline}</p>
              <div className="space-y-2">
                {funnel.stages.map((stage) => (
                  <div key={stage.name} className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: stage.color }} />
                    <span className="text-sm text-gray-600 w-32">{stage.name}</span>
                    <div className="flex-1 h-6 bg-gray-100 rounded overflow-hidden">
                      <div
                        className="h-full rounded flex items-center px-2"
                        style={{
                          backgroundColor: stage.color + '30',
                          borderLeft: `3px solid ${stage.color}`,
                          width: `${Math.max(stage.count * 10, 20)}%`,
                          maxWidth: '100%',
                        }}
                      >
                        <span className="text-xs font-medium" style={{ color: stage.color }}>
                          {stage.count}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {funnels.length === 0 && <p className="text-sm text-gray-400">No pipeline data yet</p>}
        </div>
      </div>
    </div>
  );
}
