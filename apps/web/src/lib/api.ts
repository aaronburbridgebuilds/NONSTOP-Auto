const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

class ApiClient {
  private token: string | null = null;

  setToken(token: string) {
    this.token = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('nonstop_token', token);
    }
  }

  getToken(): string | null {
    if (this.token) return this.token;
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('nonstop_token');
    }
    return this.token;
  }

  clearToken() {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('nonstop_token');
    }
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers as Record<string, string> ?? {}),
      },
    });

    if (response.status === 401) {
      this.clearToken();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      throw new Error('Unauthorized');
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: 'Request failed' } }));
      throw new Error(error.error?.message ?? 'Request failed');
    }

    if (response.status === 204) return {} as T;
    return response.json();
  }

  // Auth
  login(email: string, password: string) {
    return this.request<{ token: string; user: Record<string, unknown>; organization: Record<string, unknown> }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  register(data: { email: string; password: string; name: string; organizationName: string }) {
    return this.request<{ token: string; user: Record<string, unknown>; organization: Record<string, unknown> }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  getMe() {
    return this.request<{ user: Record<string, unknown>; organization: Record<string, unknown> }>('/api/auth/me');
  }

  // Contacts
  getContacts(params?: Record<string, string>) {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.request(`/api/contacts${qs}`);
  }

  getContact(id: string) { return this.request(`/api/contacts/${id}`); }
  createContact(data: Record<string, unknown>) { return this.request('/api/contacts', { method: 'POST', body: JSON.stringify(data) }); }
  updateContact(id: string, data: Record<string, unknown>) { return this.request(`/api/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(data) }); }
  deleteContact(id: string) { return this.request(`/api/contacts/${id}`, { method: 'DELETE' }); }

  // Pipelines
  getPipelines() { return this.request('/api/pipelines'); }
  getPipeline(id: string) { return this.request(`/api/pipelines/${id}`); }
  moveContact(contactId: string, stageId: string) { return this.request('/api/pipelines/move-contact', { method: 'POST', body: JSON.stringify({ contactId, stageId }) }); }

  // Workflows
  getWorkflows() { return this.request('/api/workflows'); }
  getWorkflow(id: string) { return this.request(`/api/workflows/${id}`); }
  createWorkflow(data: Record<string, unknown>) { return this.request('/api/workflows', { method: 'POST', body: JSON.stringify(data) }); }
  updateWorkflow(id: string, data: Record<string, unknown>) { return this.request(`/api/workflows/${id}`, { method: 'PATCH', body: JSON.stringify(data) }); }

  // Messaging
  getConversations() { return this.request('/api/messaging/conversations'); }
  getMessages(conversationId: string) { return this.request(`/api/messaging/conversations/${conversationId}/messages`); }
  sendSMS(contactId: string, body: string) { return this.request('/api/messaging/send-sms', { method: 'POST', body: JSON.stringify({ contactId, body }) }); }
  sendEmail(contactId: string, subject: string, body: string) { return this.request('/api/messaging/send-email', { method: 'POST', body: JSON.stringify({ contactId, subject, body }) }); }

  // Calendar
  getAppointments(start?: string, end?: string) {
    const params = new URLSearchParams();
    if (start) params.set('start', start);
    if (end) params.set('end', end);
    return this.request(`/api/calendar/appointments?${params}`);
  }
  createAppointment(data: Record<string, unknown>) { return this.request('/api/calendar/appointments', { method: 'POST', body: JSON.stringify(data) }); }
  getAvailableSlots(date: string, duration?: number) {
    const params = new URLSearchParams({ date });
    if (duration) params.set('duration', String(duration));
    return this.request(`/api/calendar/available-slots?${params}`);
  }

  // Campaigns
  getCampaigns() { return this.request('/api/campaigns'); }
  getCampaign(id: string) { return this.request(`/api/campaigns/${id}`); }
  createCampaign(data: Record<string, unknown>) { return this.request('/api/campaigns', { method: 'POST', body: JSON.stringify(data) }); }
  enrollContacts(campaignId: string, contactIds: string[]) { return this.request(`/api/campaigns/${campaignId}/enroll`, { method: 'POST', body: JSON.stringify({ contactIds }) }); }

  // Funnels
  getFunnels() { return this.request('/api/funnels'); }
  getFunnel(id: string) { return this.request(`/api/funnels/${id}`); }
  createFunnel(data: Record<string, unknown>) { return this.request('/api/funnels', { method: 'POST', body: JSON.stringify(data) }); }

  // Integrations
  getIntegrations() { return this.request('/api/integrations'); }
  connectIntegration(data: Record<string, unknown>) { return this.request('/api/integrations/connect', { method: 'POST', body: JSON.stringify(data) }); }
  syncIntegration(id: string) { return this.request(`/api/integrations/${id}/sync`, { method: 'POST' }); }

  // Analytics
  getDashboard() { return this.request('/api/analytics/dashboard'); }
  getLeadSources() { return this.request('/api/analytics/lead-sources'); }
  getPipelineFunnel() { return this.request('/api/analytics/pipeline-funnel'); }
}

export const api = new ApiClient();
