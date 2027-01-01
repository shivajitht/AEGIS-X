import type { InfraNode } from '../types';

export type TwinLayerMode = 'surface' | 'underground' | 'combined';

export type TwinOverlayMode =
  | 'health'
  | 'risk'
  | 'dependency'
  | 'simulation'
  | 'power'
  | 'water'
  | 'transport'
  | 'emergency';

export type ConnectionLevel = 'minimal' | 'standard' | 'detailed';

export type CameraPresetKey =
  | 'overview'
  | 'industrial'
  | 'power'
  | 'water'
  | 'healthcare'
  | 'transport'
  | 'emergency'
  | 'underground';

export interface RoadSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  kind: 'beltway' | 'avenue' | 'bridge';
}

/**
 * AEGIS-X Redesigned Metropolitan Spatial Coordinate System (148 x 120 footprint, ~3.8x area).
 *
 * Orthogonal Road Grid:
 *   Horizontal Beltways / Avenues: z = -56, -30, +30, +56
 *   Vertical   Beltways / Avenues: x = -70, -46, -20, +20, +46, +70
 *   Central River Channel:         runs east-west along z ≈ 0 (sinusoidal bend <= ±2.0)
 *
 * Every one of the 22 real backend assets sits centered in its own city block
 * with generous clearance from every neighbor AND every road centerline.
 * (Only TRN-02 Arterial Skyway Bridge intentionally spans the river on x = +46, z = 0.)
 */
export const METRO_LAYOUT: Record<string, [number, number]> = {
  // NORTHWEST — Power Generation & Substations
  'PWR-01': [-58, -43], // Helios Main Power Plant (massive industrial compound)
  'PWR-04': [-33, -43], // Westgate Distribution Node
  'PWR-03': [-58, -16], // Harbor Microgrid Storage
  'PWR-02': [-33, -16], // Grid Hub Alpha Substation
  'PWR-05': [-6, -43],  // SouthRing Relay Station (North-Central Energy Tie-Line)

  // NORTHEAST — Water Supply & Treatment Belt
  'WTR-01': [58, -43],  // Cascade Water Treatment Plant
  'WTR-02': [33, -43],  // North Ridge Elevated Reservoir
  'WTR-03': [33, -16],  // Central Booster Station
  'WTR-04': [58, -16],  // Eastside Reclamation Hub

  // CENTRAL — Civic Core & Emergency Command Centre
  'EMG-01': [0, -16],   // City Crisis Command HQ (overlooking river plaza)
  'EMG-02': [-10, 16],  // Fire & Rescue Station 1
  'EMG-03': [10, 16],   // Metro Ambulance Depot
  'EMG-04': [0, 43],    // Eastside / South Civic Response Outpost

  // SOUTHWEST — Healthcare Campus District
  'HLT-01': [-33, 16],  // Aegis Central Trauma Hospital (flagship campus)
  'HLT-02': [-58, 16],  // Metro General Hospital
  'HLT-03': [-58, 43],  // Harborview Medical Institute
  'HLT-04': [-33, 43],  // Northside Rapid Clinic

  // SOUTHEAST — Transportation & Logistics District
  'TRN-01': [33, 16],   // Nexus Grand Metro Hub
  'TRN-02': [46, 0],    // Arterial Skyway Bridge (spans river on East District Ave)
  'TRN-03': [33, 43],   // West Corridor Express Terminal
  'TRN-04': [58, 43],   // South Freight & Fuel Depot
  'TRN-05': [58, 16],   // Harbor Automated Port
};

/** Approximate footprint radius (used by automated spatial collision tests) */
export const ASSET_FOOTPRINT_RADIUS: Record<string, number> = {
  'PWR-01': 5.2,
  'PWR-02': 3.8,
  'PWR-03': 3.8,
  'PWR-04': 3.6,
  'PWR-05': 3.6,
  'WTR-01': 4.8,
  'WTR-02': 3.6,
  'WTR-03': 3.6,
  'WTR-04': 3.8,
  'HLT-01': 4.6,
  'HLT-02': 4.2,
  'HLT-03': 3.8,
  'HLT-04': 3.6,
  'TRN-01': 4.6,
  'TRN-02': 4.2,
  'TRN-03': 4.2,
  'TRN-04': 4.4,
  'TRN-05': 4.4,
  'EMG-01': 3.8,
  'EMG-02': 3.5,
  'EMG-03': 3.5,
  'EMG-04': 3.5,
};

export const ROAD_NETWORK: RoadSegment[] = [
  // Outer Beltways (width 4.2)
  { id: 'belt-n', x1: -70, z1: -56, x2: 70, z2: -56, width: 4.2, kind: 'beltway' },
  { id: 'belt-s', x1: -70, z1: 56, x2: 70, z2: 56, width: 4.2, kind: 'beltway' },
  { id: 'belt-w', x1: -70, z1: -56, x2: -70, z2: 56, width: 4.2, kind: 'beltway' },
  { id: 'belt-e', x1: 70, z1: -56, x2: 70, z2: 56, width: 4.2, kind: 'beltway' },

  // Major District Avenues (width 3.2)
  { id: 'ave-n', x1: -70, z1: -30, x2: 70, z2: -30, width: 3.2, kind: 'avenue' },
  { id: 'ave-s', x1: -70, z1: 30, x2: 70, z2: 30, width: 3.2, kind: 'avenue' },
  { id: 'blvd-wc', x1: -20, z1: -56, x2: -20, z2: 56, width: 3.4, kind: 'avenue' },
  { id: 'blvd-ec', x1: 20, z1: -56, x2: 20, z2: 56, width: 3.4, kind: 'avenue' },
  { id: 'ave-w', x1: -46, z1: -56, x2: -46, z2: 56, width: 2.8, kind: 'avenue' },
  { id: 'ave-e', x1: 46, z1: -56, x2: 46, z2: 56, width: 2.8, kind: 'avenue' },

  // Elevated River Bridges
  { id: 'br-w', x1: -46, z1: -6, x2: -46, z2: 6, width: 3.4, kind: 'bridge' },
  { id: 'br-wc', x1: -20, z1: -6, x2: -20, z2: 6, width: 4.0, kind: 'bridge' },
  { id: 'br-ec', x1: 20, z1: -6, x2: 20, z2: 6, width: 4.0, kind: 'bridge' },
];

export interface DistrictZone {
  id: string;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
}

export const CITY_DISTRICTS: DistrictZone[] = [
  { id: 'nw-power', name: 'NORTHWEST · POWER & ENERGY', x: -45, z: -29, w: 46, d: 50, color: '#f59e0b' },
  { id: 'ne-water', name: 'NORTHEAST · WATER SUPPLY', x: 45, z: -29, w: 46, d: 50, color: '#22d3ee' },
  { id: 'central-civic', name: 'CENTRAL · CIVIC & COMMAND', x: 0, z: -1, w: 36, d: 108, color: '#818cf8' },
  { id: 'sw-health', name: 'SOUTHWEST · HEALTHCARE CAMPUS', x: -45, z: 29, w: 46, d: 50, color: '#34d399' },
  { id: 'se-transport', name: 'SOUTHEAST · TRANSPORTATION', x: 45, z: 29, w: 46, d: 50, color: '#a78bfa' },
];

export const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { label: 'Metropolitan Overview', pos: [0, 74, 108], target: [0, 0, -2] },
  industrial: { label: 'Industrial District', pos: [-56, 36, 4], target: [-45, 1.5, -28] },
  power: { label: 'Power Infrastructure', pos: [-82, 34, -68], target: [-44, 2.0, -28] },
  water: { label: 'Water Infrastructure', pos: [82, 34, -68], target: [45, 2.0, -29] },
  healthcare: { label: 'Healthcare District', pos: [-82, 34, 68], target: [-45, 2.5, 29] },
  transport: { label: 'Transportation District', pos: [86, 34, 66], target: [45, 2.0, 26] },
  emergency: { label: 'Emergency Command', pos: [26, 26, -34], target: [0, 2.2, -10] },
  underground: { label: 'Underground Infrastructure', pos: [0, 48, 86], target: [0, -2.5, 0] },
};

export function getPlacedPos(node: InfraNode): { x: number; z: number } {
  const mapped = METRO_LAYOUT[node.code];
  if (mapped) return { x: mapped[0], z: mapped[1] };
  return { x: node.x * 3.8, z: node.z * 3.8 };
}

export function getLabelHeight(node: InfraNode): number {
  if (node.code === 'HLT-01') return 8.8;
  if (node.code === 'HLT-02') return 7.4;
  if (node.code === 'EMG-01') return 7.2;
  if (node.code === 'PWR-01') return 7.0;
  if (node.code === 'WTR-02') return 6.8;
  if (node.code === 'TRN-01') return 6.6;
  if (node.code === 'TRN-02') return 6.2;
  return 5.4;
}

export function classifyConnectionCategory(relType: string): 'power' | 'water' | 'transport' | 'emergency' {
  if (/power|charge|backup/.test(relType)) return 'power';
  if (/water|hydrant/.test(relType)) return 'water';
  if (/corridor|fuel|parts/.test(relType)) return 'transport';
  return 'emergency';
}

export const CONNECTION_COLORS: Record<'power' | 'water' | 'transport' | 'emergency', string> = {
  power: '#fbbf24',
  water: '#22d3ee',
  transport: '#a78bfa',
  emergency: '#fb7185',
};

export function getRiverZ(x: number): number {
  return Math.sin(x * 0.045) * 2.1;
}

export function pointToSegmentDist(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}
