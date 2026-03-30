import { BaseCRMAdapter } from './base.adapter';
import type { CRMContact, CRMAppointment } from '@nonstop/shared';

export class ServiceTitanAdapter extends BaseCRMAdapter {
  name = 'ServiceTitan';
  private baseUrl = 'https://api.servicetitan.io';
  private tenantId: string;
  private accessToken: string | null = null;

  constructor(credentials: Record<string, unknown>) {
    super(credentials);
    this.tenantId = credentials.tenantId as string;
  }

  protected getAuthHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.accessToken}`,
      'ST-App-Key': this.credentials.appKey as string,
    };
  }

  private async authenticate(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.credentials.clientId as string,
        client_secret: this.credentials.clientSecret as string,
      }),
    });

    if (!response.ok) throw new Error('ServiceTitan authentication failed');
    const data = await response.json() as { access_token: string };
    this.accessToken = data.access_token;
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.authenticate();
      return true;
    } catch {
      return false;
    }
  }

  async syncContacts(since?: Date): Promise<CRMContact[]> {
    await this.authenticate();
    const params = new URLSearchParams({ pageSize: '200' });
    if (since) params.set('modifiedOnOrAfter', since.toISOString());

    const data = await this.apiRequest(
      `${this.baseUrl}/crm/v2/tenant/${this.tenantId}/customers?${params}`
    );

    const customers = (data.data as Array<Record<string, unknown>>) ?? [];
    return customers.map((c) => ({
      externalId: String(c.id),
      firstName: (c.name as string)?.split(' ')[0] ?? '',
      lastName: (c.name as string)?.split(' ').slice(1).join(' ') ?? '',
      email: c.email as string | undefined,
      phone: c.phoneNumber as string | undefined,
      address: c.address ? JSON.stringify(c.address) : undefined,
    }));
  }

  async pushContact(contact: CRMContact): Promise<string> {
    await this.authenticate();
    const data = await this.apiRequest(
      `${this.baseUrl}/crm/v2/tenant/${this.tenantId}/customers`,
      {
        method: 'POST',
        body: JSON.stringify({
          name: `${contact.firstName} ${contact.lastName}`,
          email: contact.email,
          phoneNumber: contact.phone,
        }),
      }
    );
    return String((data as Record<string, unknown>).id);
  }

  async syncAppointments(since?: Date): Promise<CRMAppointment[]> {
    await this.authenticate();
    const params = new URLSearchParams({ pageSize: '200' });
    if (since) params.set('modifiedOnOrAfter', since.toISOString());

    const data = await this.apiRequest(
      `${this.baseUrl}/jpm/v2/tenant/${this.tenantId}/appointments?${params}`
    );

    const appointments = (data.data as Array<Record<string, unknown>>) ?? [];
    return appointments.map((a) => ({
      externalId: String(a.id),
      contactExternalId: String(a.customerId),
      title: (a.summary as string) ?? 'Service Appointment',
      startTime: new Date(a.start as string),
      endTime: new Date(a.end as string),
      status: a.status as string,
    }));
  }

  async pushAppointment(appointment: CRMAppointment): Promise<string> {
    await this.authenticate();
    const data = await this.apiRequest(
      `${this.baseUrl}/jpm/v2/tenant/${this.tenantId}/appointments`,
      {
        method: 'POST',
        body: JSON.stringify({
          customerId: parseInt(appointment.contactExternalId),
          start: appointment.startTime.toISOString(),
          end: appointment.endTime.toISOString(),
          summary: appointment.title,
        }),
      }
    );
    return String((data as Record<string, unknown>).id);
  }
}
