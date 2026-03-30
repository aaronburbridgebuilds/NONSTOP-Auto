import { BaseCRMAdapter } from './base.adapter';
import type { CRMContact, CRMAppointment } from '@nonstop/shared';

export class JobberAdapter extends BaseCRMAdapter {
  name = 'Jobber';
  private baseUrl = 'https://api.getjobber.com/api/graphql';

  protected getAuthHeaders(): Record<string, string> {
    return {
      'Authorization': `Bearer ${this.credentials.accessToken}`,
      'X-JOBBER-GRAPHQL-VERSION': '2024-12-17',
    };
  }

  private async graphql(query: string, variables?: Record<string, unknown>): Promise<Record<string, unknown>> {
    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders(),
      },
      body: JSON.stringify({ query, variables }),
    });

    if (!response.ok) throw new Error(`Jobber API error: ${response.status}`);
    const result = await response.json() as { data: Record<string, unknown>; errors?: unknown[] };
    if (result.errors) throw new Error(`Jobber GraphQL error: ${JSON.stringify(result.errors)}`);
    return result.data;
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.graphql('{ account { name } }');
      return true;
    } catch {
      return false;
    }
  }

  async syncContacts(since?: Date): Promise<CRMContact[]> {
    const data = await this.graphql(`
      query($cursor: String) {
        clients(first: 100, after: $cursor) {
          nodes {
            id
            firstName
            lastName
            emails { address primary }
            phones { number primary }
          }
        }
      }
    `);

    const clients = ((data.clients as Record<string, unknown>)?.nodes as Array<Record<string, unknown>>) ?? [];
    return clients.map((c) => {
      const emails = (c.emails as Array<Record<string, unknown>>) ?? [];
      const phones = (c.phones as Array<Record<string, unknown>>) ?? [];
      const primaryEmail = emails.find((e) => e.primary) ?? emails[0];
      const primaryPhone = phones.find((p) => p.primary) ?? phones[0];

      return {
        externalId: String(c.id),
        firstName: (c.firstName as string) ?? '',
        lastName: (c.lastName as string) ?? '',
        email: primaryEmail?.address as string | undefined,
        phone: primaryPhone?.number as string | undefined,
      };
    });
  }

  async pushContact(contact: CRMContact): Promise<string> {
    const data = await this.graphql(`
      mutation($input: ClientCreateInput!) {
        clientCreate(input: $input) {
          client { id }
        }
      }
    `, {
      input: {
        firstName: contact.firstName,
        lastName: contact.lastName,
        emails: contact.email ? [{ address: contact.email }] : [],
        phones: contact.phone ? [{ number: contact.phone }] : [],
      },
    });

    const result = data.clientCreate as Record<string, Record<string, string>>;
    return result.client.id;
  }

  async syncAppointments(since?: Date): Promise<CRMAppointment[]> {
    const data = await this.graphql(`
      query {
        jobs(first: 100) {
          nodes {
            id
            title
            client { id }
            startAt
            endAt
            status
          }
        }
      }
    `);

    const jobs = ((data.jobs as Record<string, unknown>)?.nodes as Array<Record<string, unknown>>) ?? [];
    return jobs.map((j) => ({
      externalId: String(j.id),
      contactExternalId: String((j.client as Record<string, unknown>)?.id),
      title: (j.title as string) ?? 'Job',
      startTime: new Date(j.startAt as string),
      endTime: new Date(j.endAt as string),
      status: j.status as string,
    }));
  }

  async pushAppointment(appointment: CRMAppointment): Promise<string> {
    const data = await this.graphql(`
      mutation($input: JobCreateInput!) {
        jobCreate(input: $input) {
          job { id }
        }
      }
    `, {
      input: {
        clientId: appointment.contactExternalId,
        title: appointment.title,
        startAt: appointment.startTime.toISOString(),
        endAt: appointment.endTime.toISOString(),
      },
    });

    const result = data.jobCreate as Record<string, Record<string, string>>;
    return result.job.id;
  }
}
