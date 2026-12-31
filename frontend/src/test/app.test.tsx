import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NAV_ITEMS } from '../components/Sidebar';
import { SECTOR_META, SeverityBadge, StatusBadge } from '../components/UI';
import { SOUND_META } from '../audio/soundEngine';
import { detectRecommendedQuality } from '../particles/ParticleField';
import { isDismissPhrase, isSummonPhrase } from '../ai/voiceAgent';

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
});
