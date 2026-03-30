// ─── Workflow Types ──────────────────────────────────────────

export type TriggerType =
  | 'contact.created'
  | 'contact.updated'
  | 'contact.tag_added'
  | 'funnel.submitted'
  | 'appointment.scheduled'
  | 'appointment.completed'
  | 'appointment.no_show'
  | 'appointment.cancelled'
  | 'message.received'
  | 'campaign.enrolled'
  | 'schedule.cron'
  | 'integration.synced'
  | 'manual';

export interface WorkflowTrigger {
  type: TriggerType;
  config: Record<string, unknown>;
}

export type ActionType =
  | 'send_sms'
  | 'send_email'
  | 'make_call'
  | 'update_contact'
  | 'move_pipeline_stage'
  | 'add_tag'
  | 'remove_tag'
  | 'enroll_campaign'
  | 'create_appointment'
  | 'notify_team'
  | 'webhook'
  | 'ai_respond'
  | 'wait'
  | 'condition_branch';

export interface WorkflowStep {
  id: string;
  action: ActionType;
  config: Record<string, unknown>;
  delay?: { value: number; unit: 'minutes' | 'hours' | 'days' };
}

export interface WorkflowCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'gt' | 'lt' | 'exists' | 'not_exists';
  value: unknown;
}

export interface ConditionBranchConfig {
  conditions: WorkflowCondition[];
  logic: 'and' | 'or';
  trueSteps: WorkflowStep[];
  falseSteps: WorkflowStep[];
}

// ─── Campaign Types ──────────────────────────────────────────

export interface CampaignStep {
  id: string;
  action: ActionType;
  config: Record<string, unknown>;
  delay: { value: number; unit: 'minutes' | 'hours' | 'days' };
}

export interface NurtureSequence {
  name: string;
  vertical: string;
  steps: CampaignStep[];
}

// ─── Funnel Types ────────────────────────────────────────────

export interface FunnelPageContent {
  sections: FunnelSection[];
  styles: Record<string, string>;
}

export interface FunnelSection {
  id: string;
  type: 'hero' | 'text' | 'form' | 'testimonials' | 'cta' | 'image' | 'video' | 'features';
  content: Record<string, unknown>;
  styles: Record<string, string>;
}

export interface FunnelFormField {
  id: string;
  label: string;
  type: 'text' | 'email' | 'phone' | 'select' | 'textarea' | 'checkbox';
  required: boolean;
  placeholder?: string;
  options?: string[];
}

// ─── Integration Types ───────────────────────────────────────

export interface CRMContact {
  externalId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  address?: string;
  tags?: string[];
  customFields?: Record<string, unknown>;
}

export interface CRMAppointment {
  externalId: string;
  contactExternalId: string;
  title: string;
  startTime: Date;
  endTime: Date;
  status: string;
  notes?: string;
}

export interface IntegrationAdapter {
  name: string;
  syncContacts(since?: Date): Promise<CRMContact[]>;
  pushContact(contact: CRMContact): Promise<string>;
  syncAppointments(since?: Date): Promise<CRMAppointment[]>;
  pushAppointment(appointment: CRMAppointment): Promise<string>;
  testConnection(): Promise<boolean>;
}

// ─── Voice AI Types ──────────────────────────────────────────

export interface VoiceCallEvent {
  callId: string;
  type: 'call.started' | 'call.ended' | 'call.transferred' | 'call.appointment_booked';
  phone: string;
  duration?: number;
  transcript?: string;
  recordingUrl?: string;
  appointmentData?: {
    title: string;
    startTime: string;
    endTime: string;
  };
  metadata?: Record<string, unknown>;
}

// ─── API Types ───────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
