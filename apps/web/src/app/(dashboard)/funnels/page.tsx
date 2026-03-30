'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Funnel {
  id: string;
  name: string;
  slug: string;
  isPublished: boolean;
  _count: { pages: number };
  updatedAt: string;
}

export default function FunnelsPage() {
  const [funnels, setFunnels] = useState<Funnel[]>([]);

  useEffect(() => {
    api.getFunnels().then((data) => setFunnels(data as Funnel[])).catch(console.error);
  }, []);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Funnels</h1>
          <p className="text-gray-500">Build landing pages and lead capture forms</p>
        </div>
        <button className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700">
          + Create Funnel
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {funnels.map((funnel) => (
          <div key={funnel.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex justify-between items-start mb-3">
              <h3 className="font-semibold text-gray-900">{funnel.name}</h3>
              <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                funnel.isPublished ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
              }`}>
                {funnel.isPublished ? 'Published' : 'Draft'}
              </span>
            </div>
            <p className="text-sm text-gray-500 mb-2">/{funnel.slug}</p>
            <p className="text-sm text-gray-400">{funnel._count.pages} pages</p>
          </div>
        ))}
        {funnels.length === 0 && (
          <div className="col-span-full bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <p className="text-gray-500">No funnels yet. Create your first landing page to capture leads.</p>
          </div>
        )}
      </div>
    </div>
  );
}
