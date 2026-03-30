'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface Appointment {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  status: string;
  contact: { id: string; firstName: string; lastName: string; phone: string };
  assignedTo?: { name: string };
}

const statusColors: Record<string, string> = {
  SCHEDULED: 'bg-blue-100 text-blue-700',
  CONFIRMED: 'bg-green-100 text-green-700',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-700',
  COMPLETED: 'bg-gray-100 text-gray-700',
  CANCELLED: 'bg-red-100 text-red-700',
  NO_SHOW: 'bg-orange-100 text-orange-700',
};

export default function CalendarPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  useEffect(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();
    api.getAppointments(start, end).then((data) => setAppointments(data as Appointment[])).catch(console.error);
  }, []);

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Calendar</h1>
          <p className="text-gray-500">Manage appointments and scheduling</p>
        </div>
        <button className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700">
          + Book Appointment
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="divide-y divide-gray-200">
          {appointments.map((appt) => (
            <div key={appt.id} className="p-4 hover:bg-gray-50 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="text-center w-16">
                  <p className="text-sm font-bold text-brand-600">
                    {new Date(appt.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </p>
                  <p className="text-xs text-gray-500">
                    {new Date(appt.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-gray-900">{appt.title}</p>
                  <p className="text-sm text-gray-500">
                    {appt.contact.firstName} {appt.contact.lastName}
                    {appt.contact.phone && ` - ${appt.contact.phone}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {appt.assignedTo && (
                  <span className="text-sm text-gray-500">{appt.assignedTo.name}</span>
                )}
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusColors[appt.status] ?? 'bg-gray-100 text-gray-600'}`}>
                  {appt.status}
                </span>
              </div>
            </div>
          ))}
          {appointments.length === 0 && (
            <div className="p-12 text-center text-gray-500">
              No appointments scheduled. Book your first appointment or enable Voice AI to auto-book.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
