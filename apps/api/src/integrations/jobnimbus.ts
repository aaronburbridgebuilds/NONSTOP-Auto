import { BaseCRMAdapter } from './base.adapter';
import type { CRMContact, CRMAppointment } from '@nonstop/shared';

export class JobNimbusAdapter extends BaseCRMAdapter {
  name = 'JobNimbus';
  private baseUrl = 'https://app.jobnimbus.com/api1';

  protected getAuthHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.credentials.apiToken}`,
    };
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.apiRequest(`${this.baseUrl}/contacts?count=1`);
      return true;
    } catch {
      return false;
    }
  }

  async syncContacts(since?: Date): Promise<CRMContact[]> {
    const params = new URLSearchParams({ count: '200' });
    if (since) params.set('date_updated_from', Math.floor(since.getTime() / 1000).toString());

    const data = await this.apiRequest(`${this.baseUrl}/contacts?${params}`);
    const contacts = (data.results as Array<Record<string, unknown>>) ?? [];

    return contacts.map((c) => ({
      externalId: String(c.jnid),
      firstName: (c.first_name as string) ?? '',
      lastName: (c.last_name as string) ?? '',
      email: c.email as string | undefined,
      phone: (c.mobile_phone ?? c.home_phone ?? c.work_phone) as string | undefined,
      tags: (c.tags as string[]) ?? [],
    }));
  }

  async pushContact(contact: CRMContact): Promise<string> {
    const data = await this.apiRequest(`${this.baseUrl}/contacts`, {
      method: 'POST',
      body: JSON.stringify({
        first_name: contact.firstName,
        last_name: contact.lastName,
        email: contact.email,
        mobile_phone: contact.phone,
        record_type_name: 'Contact',
      }),
    });
    return String((data as Record<string, unknown>).jnid);
  }

  async syncAppointments(since?: Date): Promise<CRMAppointment[]> {
    const data = await this.apiRequest(`${this.baseUrl}/activities?count=200&type=appointment`);
    const activities = (data.results as Array<Record<string, unknown>>) ?? [];

    return activities.map((a) => ({
      externalId: String(a.jnid),
      contactExternalId: String(a.related ?? ''),
      title: (a.title as string) ?? 'Appointment',
      startTime: new Date((a.date_start as number) * 1000),
      endTime: new Date((a.date_end as number) * 1000),
      status: (a.status_name as string) ?? 'scheduled',
    }));
  }

  async pushAppointment(appointment: CRMAppointment): Promise<string> {
    const data = await this.apiRequest(`${this.baseUrl}/activities`, {
      method: 'POST',
      body: JSON.stringify({
        type: 'appointment',
        title: appointment.title,
        date_start: Math.floor(appointment.startTime.getTime() / 1000),
        date_end: Math.floor(appointment.endTime.getTime() / 1000),
        related: appointment.contactExternalId,
        record_type_name: 'Activity',
      }),
    });
    return String((data as Record<string, unknown>).jnid);
  }
}
