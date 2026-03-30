import type { IntegrationAdapter, CRMContact, CRMAppointment } from '@nonstop/shared';

export abstract class BaseCRMAdapter implements IntegrationAdapter {
  abstract name: string;
  protected credentials: Record<string, unknown>;

  constructor(credentials: Record<string, unknown>) {
    this.credentials = credentials;
  }

  abstract syncContacts(since?: Date): Promise<CRMContact[]>;
  abstract pushContact(contact: CRMContact): Promise<string>;
  abstract syncAppointments(since?: Date): Promise<CRMAppointment[]>;
  abstract pushAppointment(appointment: CRMAppointment): Promise<string>;
  abstract testConnection(): Promise<boolean>;

  protected async apiRequest(
    url: string,
    options: RequestInit = {}
  ): Promise<Record<string, unknown>> {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders(),
        ...(options.headers as Record<string, string> ?? {}),
      },
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${await response.text()}`);
    }

    return response.json() as Promise<Record<string, unknown>>;
  }

  protected abstract getAuthHeaders(): Record<string, string>;
}

export function getAdapter(
  provider: string,
  credentials: Record<string, unknown>
): IntegrationAdapter | null {
  const adapters: Record<string, new (creds: Record<string, unknown>) => BaseCRMAdapter> = {};

  // Dynamic imports would go here, but for now we use a registry pattern
  try {
    const AdapterClass = adapters[provider];
    if (AdapterClass) return new AdapterClass(credentials);
  } catch {
    // Adapter not found
  }

  return null;
}
