'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Workflow {
  id: string;
  name: string;
  description: string;
  trigger: { type: string };
  isActive: boolean;
  _count: { executions: number };
  updatedAt: string;
}

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);

  useEffect(() => {
    api.getWorkflows().then((data) => setWorkflows(data as Workflow[])).catch(console.error);
  }, []);

  async function toggleWorkflow(id: string, isActive: boolean) {
    await api.updateWorkflow(id, { isActive: !isActive });
    setWorkflows((prev) => prev.map((w) => w.id === id ? { ...w, isActive: !isActive } : w));
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Workflows</h1>
          <p className="text-gray-500">Automate your lead management and sales nurturing</p>
        </div>
        <button className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700">
          + Create Workflow
        </button>
      </div>

      <div className="grid gap-4">
        {workflows.map((workflow) => (
          <div key={workflow.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-semibold text-gray-900">{workflow.name}</h3>
                {workflow.description && <p className="text-sm text-gray-500 mt-1">{workflow.description}</p>}
                <div className="flex items-center gap-4 mt-3">
                  <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                    Trigger: {workflow.trigger.type}
                  </span>
                  <span className="text-xs text-gray-500">
                    {workflow._count.executions} executions
                  </span>
                </div>
              </div>
              <button
                onClick={() => toggleWorkflow(workflow.id, workflow.isActive)}
                className={`px-3 py-1 text-sm font-medium rounded-full ${
                  workflow.isActive
                    ? 'bg-green-100 text-green-700'
                    : 'bg-gray-100 text-gray-500'
                }`}
              >
                {workflow.isActive ? 'Active' : 'Inactive'}
              </button>
            </div>
          </div>
        ))}
        {workflows.length === 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <p className="text-gray-500">No workflows yet. Create your first automation to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}
