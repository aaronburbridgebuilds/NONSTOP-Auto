import { BaseCRMAdapter } from './base.adapter';
import type { CRMContact, CRMAppointment } from '@nonstop/shared';

export class AccuLynxAdapter extends BaseCRMAdapter {
  name = 'AccuLynx';
  private baseUrl = 'https://api.acculynx.com/api/v2';

  protected getAuthHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.credentials.apiKey}`,
    };
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.apiRequest(`${this.baseUrl}/company`);
      return true;
    } catch {
      return false;
    }
  }

  async syncContacts(since?: Date): Promise<CRMContact[]> {
    const params = new URLSearchParams({ pageSize: '100' });
    if (since) params.set('modifiedAfter', since.toISOString());

    const data = await this.apiRequest(`${this.baseUrl}/contacts?${params}`);
    const contacts = (data.items as Array<Record<string, unknown>>) ?? [];

    return contacts.map((c) => ({
      externalId: String(c.id),
      firstName: (c.firstName as string) ?? '',
      lastName: (c.lastName as string) ?? '',
      email: c.email as string | undefined,
      phone: c.phone as string | undefined,
    }));
  }

  async pushContact(contact: CRMContact): Promise<string> {
    const data = await this.apiRequest(`${this.baseUrl}/contacts`, {
      method: 'POST',
      body: JSON.stringify({
        firstName: contact.firstName,
        lastName: contact.lastName,
        email: contact.email,
        phone: contact.phone,
      }),
    });
    return String((data as Record<string, unknown>).id);
  }

  async syncAppointments(since?: Date): Promise<CRMAppointment[]> {
    const params = new URLSearchParams({ pageSize: '100' });
    if (since) params.set('modifiedAfter', since.toISOString());

    const data = await this.apiRequest(`${this.baseUrl}/appointments?${params}`);
    const appointments = (data.items as Array<Record<string, unknown>>) ?? [];

    return appointments.map((a) => ({
      externalId: String(a.id),
      contactExternalId: String(a.contactId),
      title: (a.title as string) ?? 'Appointment',
      startTime: new Date(a.startDateTime as string),
      endTime: new Date(a.endDateTime as string),
      status: a.status as string,
    }));
  }

  async pushAppointment(appointment: CRMAppointment): Promise<string> {
    const data = await this.apiRequest(`${this.baseUrl}/appointments`, {
      method: 'POST',
      body: JSON.stringify({
        contactId: appointment.contactExternalId,
        title: appointment.title,
        startDateTime: appointment.startTime.toISOString(),
        endDateTime: appointment.endTime.toISOString(),
      }),
    });
    return String((data as Record<string, unknown>).id);
  }
}
