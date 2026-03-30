import { BaseCRMAdapter } from './base.adapter';
import type { CRMContact, CRMAppointment } from '@nonstop/shared';

export class HousecallProAdapter extends BaseCRMAdapter {
  name = 'Housecall Pro';
  private baseUrl = 'https://api.housecallpro.com';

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
    const params = new URLSearchParams({ page_size: '200' });
    if (since) params.set('updated_at_gte', since.toISOString());

    const data = await this.apiRequest(`${this.baseUrl}/customers?${params}`);
    const customers = (data.customers as Array<Record<string, unknown>>) ?? [];

    return customers.map((c) => ({
      externalId: String(c.id),
      firstName: (c.first_name as string) ?? '',
      lastName: (c.last_name as string) ?? '',
      email: c.email as string | undefined,
      phone: (c.mobile_number ?? c.home_number) as string | undefined,
      tags: (c.tags as string[]) ?? [],
    }));
  }

  async pushContact(contact: CRMContact): Promise<string> {
    const data = await this.apiRequest(`${this.baseUrl}/customers`, {
      method: 'POST',
      body: JSON.stringify({
        first_name: contact.firstName,
        last_name: contact.lastName,
        email: contact.email,
        mobile_number: contact.phone,
      }),
    });
    return String((data as Record<string, unknown>).id);
  }

  async syncAppointments(since?: Date): Promise<CRMAppointment[]> {
    const params = new URLSearchParams({ page_size: '200' });
    if (since) params.set('updated_at_gte', since.toISOString());

    const data = await this.apiRequest(`${this.baseUrl}/jobs?${params}`);
    const jobs = (data.jobs as Array<Record<string, unknown>>) ?? [];

    return jobs.map((j) => ({
      externalId: String(j.id),
      contactExternalId: String(j.customer_id),
      title: (j.description as string) ?? 'Service Job',
      startTime: new Date(j.scheduled_start as string),
      endTime: new Date(j.scheduled_end as string),
      status: j.work_status as string,
    }));
  }

  async pushAppointment(appointment: CRMAppointment): Promise<string> {
    const data = await this.apiRequest(`${this.baseUrl}/jobs`, {
      method: 'POST',
      body: JSON.stringify({
        customer_id: appointment.contactExternalId,
        description: appointment.title,
        scheduled_start: appointment.startTime.toISOString(),
        scheduled_end: appointment.endTime.toISOString(),
      }),
    });
    return String((data as Record<string, unknown>).id);
  }
}
