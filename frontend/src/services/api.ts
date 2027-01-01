import type {
  AnomalyItem,
  DashboardOverview,
  DepEdge,
  IncidentItem,
  InfraNode,
  OptimizationResponse,
  PredictionItem,
  ReportItem,
  SensorReading,
  SimulationRun,
  User,
  VulnerabilityResponse,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string) || '/api';
const TOKEN_KEY = 'aegis_x_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const resp = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (resp.status === 401 && !path.includes('/auth/login')) {
    setStoredToken(null);
    window.dispatchEvent(new Event('aegis-auth-expired'));
  }

  if (!resp.ok) {
    let message = `Request failed (${resp.status})`;
    try {
      const errBody = await resp.json();
      if (typeof errBody.detail === 'string') {
        message = errBody.detail;
      } else if (Array.isArray(errBody.detail)) {
        message = errBody.detail.map((e: any) => e?.msg || String(e)).join('; ');
      } else {
        message = errBody.message || message;
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  return resp.json() as Promise<T>;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (full_name: string, email: string, password: string) =>
    request<{ access_token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password }),
    }),
  me: () => request<User>('/auth/me'),

  // Dashboard
  getOverview: () => request<DashboardOverview>('/dashboard/overview'),

  // Infrastructure & Monitoring
  getGraph: (sector?: string) =>
    request<{ data_mode: string; nodes: InfraNode[]; edges: DepEdge[] }>(
      `/infrastructure/graph${sector && sector !== 'all' ? `?sector=${encodeURIComponent(sector)}` : ''}`
    ),
  getNodeDetail: (nodeId: number) =>
    request<{
      node: InfraNode;
      upstream: any[];
      downstream: any[];
      readings: SensorReading[];
      anomalies: any[];
      prediction: any | null;
    }>(`/infrastructure/nodes/${nodeId}`),
  triggerTick: (inject_spike_node_id?: number | null, spike_magnitude = 1.65) =>
    request<{ readings_created: number; timestamp: string; injected_spike_nodes: string[] }>(
      '/monitoring/tick',
      {
        method: 'POST',
        body: JSON.stringify({ inject_spike_node_id: inject_spike_node_id ?? null, spike_magnitude }),
      }
    ),

  // Anomalies
  getAnomalies: (severity = 'ALL', status = 'ALL') =>
    request<{ items: AnomalyItem[]; disclaimer: string }>(
      `/anomalies?severity=${encodeURIComponent(severity)}&status=${encodeURIComponent(status)}`
    ),
  runAnomalyDetection: (contamination = 0.1, z_threshold = 2.2) =>
    request<{
      new_anomalies_found: number;
      total_active_anomalies: number;
      engine: string;
      analyzed_nodes: number;
    }>('/anomalies/run', {
      method: 'POST',
      body: JSON.stringify({ contamination, z_threshold }),
    }),
  updateAnomalyStatus: (id: number, status: 'DETECTED' | 'ACKNOWLEDGED' | 'DISMISSED') =>
    request<{ id: number; status: string }>(`/anomalies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Predictions
  getPredictions: (horizon_hours = 24) =>
    request<{ horizon_hours: number; items: PredictionItem[]; disclaimer: string }>(
      `/predictions?horizon_hours=${horizon_hours}`
    ),
  runPredictions: (horizon_hours = 24) =>
    request<{ predictions_generated: number; horizon_hours: number; high_or_critical_count: number }>(
      '/predictions/run',
      {
        method: 'POST',
        body: JSON.stringify({ horizon_hours }),
      }
    ),

  // Simulations
  getSimulations: () => request<{ items: SimulationRun[] }>('/simulations'),
  runSimulation: (payload: {
    name: string;
    initial_node_id: number;
    severity: number;
    recovery_enabled: boolean;
    max_steps?: number;
  }) =>
    request<SimulationRun>('/simulations/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteSimulation: (id: number) =>
    request<{ deleted: boolean }>(`/simulations/${id}`, { method: 'DELETE' }),

  // Vulnerability & Optimization
  getVulnerability: () => request<VulnerabilityResponse>('/vulnerability'),
  runOptimization: (payload: {
    demand_surge_pct: number;
    reserve_floor_pct: number;
    priority_sectors: string[];
  }) =>
    request<OptimizationResponse>('/optimization/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Incidents
  getIncidents: (status = 'ALL', severity = 'ALL', search = '') => {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') params.set('status', status);
    if (severity && severity !== 'ALL') params.set('severity', severity);
    if (search.trim()) params.set('search', search.trim());
    return request<{ items: IncidentItem[] }>(`/incidents?${params.toString()}`);
  },
  createIncident: (payload: {
    title: string;
    description: string;
    sector: string;
    severity: string;
    node_id: number | null;
    assigned_to: string;
  }) =>
    request<IncidentItem>('/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateIncident: (id: number, payload: Partial<Pick<IncidentItem, 'status' | 'severity' | 'assigned_to' | 'resolution_summary'>>) =>
    request<IncidentItem>(`/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  addIncidentNote: (id: number, content: string) =>
    request<IncidentItem>(`/incidents/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  deleteIncident: (id: number) =>
    request<{ deleted: boolean }>(`/incidents/${id}`, { method: 'DELETE' }),

  // Reports
  getReports: () => request<{ items: ReportItem[] }>('/reports'),
  generateReport: (payload: {
    title: string;
    report_type: string;
    include_simulation_id?: number | null;
  }) =>
    request<ReportItem>('/reports/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadReportBlob: async (reportId: number, filename: string) => {
    const token = getStoredToken();
    const resp = await fetch(`${API_BASE}/reports/${reportId}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!resp.ok) throw new Error('Failed to download PDF report.');
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Settings
  getSettings: () => request<{ settings: Record<string, any>; role: string }>('/settings'),
  updateSettings: (key: string, values: Record<string, any>) =>
    request<{ key: string; values: Record<string, any> }>(`/settings/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ values }),
    }),
};
