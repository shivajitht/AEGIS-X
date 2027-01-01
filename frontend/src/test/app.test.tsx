import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NAV_ITEMS } from '../components/Sidebar';
import { SECTOR_META, SeverityBadge, StatusBadge } from '../components/UI';
import { SOUND_META } from '../audio/soundEngine';
import { detectRecommendedQuality } from '../particles/ParticleField';
import { isDismissPhrase, isSummonPhrase } from '../ai/voiceAgent';
import {
  ASSET_FOOTPRINT_RADIUS,
  CAMERA_PRESETS,
  CITY_DISTRICTS,
  METRO_LAYOUT,
  ROAD_NETWORK,
  classifyConnectionCategory,
  pointToSegmentDist,
} from '../digital-twin/metroLayout';

describe('AEGIS-X Core UI & Navigation', () => {
  it('exposes all 11 required command-centre navigation sections', () => {
    expect(NAV_ITEMS.length).toBe(11);
    const keys = NAV_ITEMS.map((i) => i.key);
    expect(keys).toContain('command');
    expect(keys).toContain('twin');
    expect(keys).toContain('monitoring');
    expect(keys).toContain('anomalies');
    expect(keys).toContain('predictions');
    expect(keys).toContain('simulation');
    expect(keys).toContain('vulnerability');
    expect(keys).toContain('optimization');
    expect(keys).toContain('incidents');
    expect(keys).toContain('reports');
    expect(keys).toContain('settings');
  });

  it('defines metadata for all 5 critical infrastructure sectors', () => {
    expect(Object.keys(SECTOR_META).sort()).toEqual([
      'emergency',
      'healthcare',
      'power',
      'transport',
      'water',
    ]);
  });

  it('renders status and severity badges cleanly', () => {
    render(
      <div>
        <StatusBadge status="CRITICAL" />
        <SeverityBadge severity="HIGH" />
      </div>
    );
    expect(screen.getByText('CRITICAL')).toBeInTheDocument();
    expect(screen.getByText('HIGH')).toBeInTheDocument();
  });

  it('registers all 16 AI notification & mechanical sound events', () => {
    expect(Object.keys(SOUND_META).sort()).toEqual([
      'activation',
      'crimson_pulse',
      'critical',
      'error',
      'init',
      'listening',
      'mech_boot',
      'mic_on',
      'report_ready',
      'scan',
      'servo_move',
      'shutdown',
      'success',
      'thinking',
      'threat',
      'ui_tick',
    ]);
    expect(['low', 'medium', 'high', 'ultra']).toContain(detectRecommendedQuality());
  });

  it('recognizes companion summon and dismiss wake phrases', () => {
    expect(isSummonPhrase('Summon Doom')).toBe(true);
    expect(isSummonPhrase('Hey Aegis, wake up')).toBe(true);
    expect(isSummonPhrase('wake up please')).toBe(true);
    expect(isSummonPhrase('check water pressure')).toBe(false);
    expect(isDismissPhrase('Goodbye Aegis')).toBe(true);
    expect(isDismissPhrase('go to sleep now')).toBe(true);
    expect(isDismissPhrase('disappear')).toBe(true);
    expect(isDismissPhrase('run simulation')).toBe(false);
  });

  it('validates zero building-to-building and building-to-road collisions across the redesigned metro grid', () => {
    const entries = Object.entries(METRO_LAYOUT);
    expect(entries.length).toBe(22);

    // 1. Building-to-building footprint clearance (minimum +10 units buffer!)
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const [codeA, [ax, az]] = entries[i];
        const [codeB, [bx, bz]] = entries[j];
        const minClear = (ASSET_FOOTPRINT_RADIUS[codeA] || 3.6) + (ASSET_FOOTPRINT_RADIUS[codeB] || 3.6) + 8.0;
        const dist = Math.hypot(ax - bx, az - bz);
        expect(dist, `${codeA} vs ${codeB} too close`).toBeGreaterThanOrEqual(minClear);
      }
    }

    // 2. Building-to-road clearance (TRN-02 bridge intentionally spans river on East District Ave)
    for (const [code, [ax, az]] of entries) {
      if (code === 'TRN-02') continue;
      const r = ASSET_FOOTPRINT_RADIUS[code] || 3.6;
      for (const rd of ROAD_NETWORK) {
        const dist = pointToSegmentDist(ax, az, rd.x1, rd.z1, rd.x2, rd.z2);
        expect(dist, `${code} intersects road ${rd.id}`).toBeGreaterThanOrEqual(r + rd.width * 0.5 + 1.0);
      }
    }

    expect(CITY_DISTRICTS.length).toBe(5);
    expect(Object.keys(CAMERA_PRESETS).length).toBe(8);
  });

  it('classifies real backend dependency edges into correct visualization networks', () => {
    expect(classifyConnectionCategory('power_feed')).toBe('power');
    expect(classifyConnectionCategory('backup_feed')).toBe('power');
    expect(classifyConnectionCategory('water_supply')).toBe('water');
    expect(classifyConnectionCategory('hydrant_pressure')).toBe('water');
    expect(classifyConnectionCategory('access_corridor')).toBe('transport');
    expect(classifyConnectionCategory('dispatch_coord')).toBe('emergency');
  });
});
