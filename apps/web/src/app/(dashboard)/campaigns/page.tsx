'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Campaign {
  id: string;
  name: string;
  type: string;
  status: string;
  _count: { enrollments: number };
  updatedAt: string;
}

const typeLabels: Record<string, string> = {
  NURTURE: 'Nurture Sequence',
  REACTIVATION: 'Lead Reactivation',
  REVIEW_REQUEST: 'Review Request',
  REFERRAL: 'Referral Program',
  MEMBERSHIP: 'Membership Club',
  CUSTOM: 'Custom Campaign',
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    api.getCampaigns().then((data) => setCampaigns(data as Campaign[])).catch(console.error);
  }, []);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaigns</h1>
          <p className="text-gray-500">Nurture sequences, reactivation, reviews, and referrals</p>
        </div>
        <button className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700">
          + Create Campaign
        </button>
      </div>

      <div className="grid gap-4">
        {campaigns.map((campaign) => (
          <div key={campaign.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-semibold text-gray-900">{campaign.name}</h3>
                <p className="text-sm text-gray-500 mt-1">{typeLabels[campaign.type] ?? campaign.type}</p>
                <p className="text-sm text-gray-400 mt-2">{campaign._count.enrollments} enrolled contacts</p>
              </div>
              <span className={`px-3 py-1 text-sm font-medium rounded-full ${
                campaign.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                campaign.status === 'PAUSED' ? 'bg-yellow-100 text-yellow-700' :
                'bg-gray-100 text-gray-500'
              }`}>
                {campaign.status}
              </span>
            </div>
          </div>
        ))}
        {campaigns.length === 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <p className="text-gray-500">No campaigns yet. Create a nurture sequence to automate your follow-ups.</p>
          </div>
        )}
      </div>
    </div>
  );
}
