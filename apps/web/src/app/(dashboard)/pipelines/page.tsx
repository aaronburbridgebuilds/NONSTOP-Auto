'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Stage {
  id: string;
  name: string;
  color: string;
  order: number;
  contacts: Array<{ id: string; firstName: string; lastName: string; phone: string; email: string }>;
}

interface Pipeline {
  id: string;
  name: string;
  stages: Stage[];
}

export default function PipelinesPage() {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [activePipeline, setActivePipeline] = useState<Pipeline | null>(null);

  useEffect(() => {
    loadPipelines();
  }, []);

  async function loadPipelines() {
    const data = await api.getPipelines() as Pipeline[];
    setPipelines(data);
    if (data.length > 0) {
      const full = await api.getPipeline(data[0].id) as Pipeline;
      setActivePipeline(full);
    }
  }

  async function handleDrop(contactId: string, stageId: string) {
    await api.moveContact(contactId, stageId);
    if (activePipeline) {
      const updated = await api.getPipeline(activePipeline.id) as Pipeline;
      setActivePipeline(updated);
    }
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pipeline</h1>
          <p className="text-gray-500">Track leads through your sales process</p>
        </div>
      </div>

      {activePipeline && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {activePipeline.stages.map((stage) => (
            <div key={stage.id} className="flex-shrink-0 w-72">
              <div className="bg-gray-100 rounded-xl p-3">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: stage.color }} />
                    <h3 className="font-semibold text-gray-900 text-sm">{stage.name}</h3>
                  </div>
                  <span className="text-xs text-gray-500 bg-white px-2 py-0.5 rounded-full">
                    {stage.contacts?.length ?? 0}
                  </span>
                </div>
                <div className="space-y-2">
                  {stage.contacts?.map((contact) => (
                    <div key={contact.id} className="bg-white rounded-lg p-3 shadow-sm border border-gray-200 cursor-pointer hover:shadow-md transition-shadow">
                      <p className="font-medium text-gray-900 text-sm">
                        {contact.firstName} {contact.lastName}
                      </p>
                      {contact.phone && <p className="text-xs text-gray-500 mt-1">{contact.phone}</p>}
                      {contact.email && <p className="text-xs text-gray-500">{contact.email}</p>}
                    </div>
                  ))}
                  {(!stage.contacts || stage.contacts.length === 0) && (
                    <p className="text-center text-xs text-gray-400 py-4">No contacts</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
