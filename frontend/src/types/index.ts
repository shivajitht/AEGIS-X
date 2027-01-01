export type Sector = 'power' | 'water' | 'healthcare' | 'transport' | 'emergency';
export type NodeStatus = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'RECOVERY';
export type PageKey =
  | 'command'
  | 'twin'
  | 'monitoring'
  | 'anomalies'
  | 'predictions'
  | 'simulation'
  | 'vulnerability'
  | 'optimization'
  | 'incidents'
  | 'reports'
  | 'settings';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'admin' | 'analyst' | 'operator' | string;
  is_active: boolean;
  created_at: string;
}

export interface InfraNode {
  id: number;
  code: string;
  name: string;
  sector: Sector;
  subtype: string;
  status: NodeStatus;
  health_score: number;
  load_pct: number;
  capacity: number;
  unit: string;
  backup_capacity_pct: number;
  primary_metric: string;
  x: number;
  y: number;
  z: number;
  district: string;
  description: string;
  updated_at?: string;
}

export interface DepEdge {
  id: number;
  source_id: number;
  target_id: number;
  weight: number;
  relationship_type: string;
  latency_steps: number;
  criticality: string;
  description: string;
}

export interface SensorReading {
  id: number;
  metric_name: string;
  value: number;
  unit: string;
  baseline_value: number;
  health_snapshot: number;
  is_anomaly: boolean;
  recorded_at: string;
}

export interface AnomalyItem {
  id: number;
  node_id: number;
  node_code: string;
  node_name: string;
  sector: Sector;
  metric_name: string;
  observed_value: number;
  expected_value: number;
  z_score: number;
  iforest_score: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'DETECTED' | 'ACKNOWLEDGED' | 'DISMISSED';
  explanation: string;
  detected_at: string;
}

export interface PredictionItem {
  id: number;
  node_id: number;
  node_code: string;
  node_name: string;
  sector: Sector;
  horizon_hours: number;
  failure_probability: number;
  risk_score: number;
  risk_level: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  confidence: number;
  trend: 'IMPROVING' | 'STABLE' | 'DEGRADING';
  factors: { factor: string; impact: number; detail: string }[];
  forecast_series: {
    label: string;
    timestamp: string;
    projected_health: number;
    risk_score: number;
    lower_bound: number;
    upper_bound: number;
  }[];
  model_name: string;
  created_at: string;
}

export interface SimulationTimelineStep {
  step: number;
  time_label: string;
  events: {
    node_id: number;
    node_code: string;
    node_name: string;
    sector: Sector;
    action: string;
    status: NodeStatus;
    health_after: number;
    source_code?: string;
    detail: string;
  }[];
  node_statuses: Record<string, NodeStatus>;
  node_healths: Record<string, number>;
  active_critical: number;
  active_warning: number;
  active_recovery: number;
}

export interface SimulationRun {
  id: number;
  name: string;
  initial_node_id: number | null;
  initial_node_name: string;
  severity: number;
  recovery_enabled: boolean;
  total_affected: number;
  critical_affected: number;
  peak_risk_score: number;
  duration_steps: number;
  timeline: SimulationTimelineStep[];
  node_states: Record<
    string,
    {
      id: number;
      name: string;
      sector: Sector;
      initial_health: number;
      min_health: number;
      final_health: number;
      final_status: NodeStatus;
      impact_score: number;
      backup_triggered: boolean;
    }
  >;
  sector_impact: Record<string, { nodes: number; affected: number; avg_drop: number }>;
  summary: string;
  created_by: string;
  created_at: string;
}

export interface VulnerabilityNode {
  node_id: number;
  code: string;
  name: string;
  sector: Sector;
  district: string;
  vulnerability_score: number;
  vulnerability_level: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  resilience_score?: number;
  recovery_priority?: 'IMMEDIATE' | 'HIGH' | 'ROUTINE';
  in_degree: number;
  out_degree: number;
  betweenness_centrality: number;
  cascade_reach_index: number;
  backup_capacity_pct: number;
  is_spof: boolean;
  sole_dependents: string[];
  explanation: string;
  recommendations: string[];
}

export interface VulnerabilityResponse {
  overall_vulnerability_index: number;
  network_resilience_score?: number;
  sector_resilience?: { sector: Sector; avg_resilience: number; node_count: number }[];
  total_nodes: number;
  total_edges: number;
  spof_count: number;
  critical_nodes_count: number;
  nodes: VulnerabilityNode[];
  single_points_of_failure: VulnerabilityNode[];
  methodology: string;
}

export interface OptimizationResponse {
  solver: string;
  demand_surge_pct: number;
  reserve_floor_pct: number;
  total_baseline_shortage: number;
  total_optimized_shortage: number;
  shortage_reduction_pct: number;
  sectors: {
    sector: Sector;
    label: string;
    priority_weight: number;
    demand_index: number;
    available_index: number;
    baseline_allocation: number;
    optimized_allocation: number;
    baseline_shortage: number;
    optimized_shortage: number;
    baseline_coverage_pct: number;
    optimized_coverage_pct: number;
    gain_pct: number;
    utilization_pct: number;
  }[];
  assumptions: string;
}

export interface IncidentNote {
  id: number;
  incident_id: number;
  author_name: string;
  content: string;
  created_at: string;
}

export interface IncidentItem {
  id: number;
  code: string;
  title: string;
  description: string;
  sector: Sector;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'New' | 'Investigating' | 'Active' | 'Contained' | 'Resolved';
  node_id: number | null;
  node_name: string;
  assigned_to: string;
  resolution_summary: string;
  created_at: string;
  updated_at: string;
  notes: IncidentNote[];
}

export interface ReportItem {
  id: number;
  report_code: string;
  title: string;
  report_type: string;
  file_size_bytes: number;
  summary: string;
  created_by: string;
  created_at: string;
}

export interface DashboardOverview {
  data_mode: string;
  system_status: string;
  kpis: {
    total_nodes: number;
    total_edges: number;
    avg_health: number;
    active_anomalies: number;
    open_incidents: number;
    spof_count: number;
    vulnerability_index: number;
    status_counts: Record<NodeStatus, number>;
  };
  sectors: {
    sector: Sector;
    count: number;
    avg_health: number;
    avg_load: number;
    warnings: number;
    critical: number;
  }[];
  recent_anomalies: any[];
  top_predictions: any[];
  recent_incidents: IncidentItem[];
  latest_simulation: {
    id: number;
    name: string;
    total_affected: number;
    critical_affected: number;
    peak_risk_score: number;
    summary: string;
  } | null;
  ai_summary: string;
  timestamp: string;
}
