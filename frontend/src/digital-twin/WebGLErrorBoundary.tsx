import React from 'react';
import type { DepEdge, InfraNode, NodeStatus } from '../types';
import { SECTOR_META, STATUS_COLORS } from '../components/UI';

interface FallbackProps {
  nodes: InfraNode[];
  edges: DepEdge[];
  statusOverrides?: Record<string, NodeStatus> | null;
  selectedNodeId: number | null;
  onSelectNode: (id: number) => void;
  reason?: string;
}

export const Topology2DFallback: React.FC<FallbackProps> = ({
  nodes,
  edges,
  statusOverrides,
  selectedNodeId,
  onSelectNode,
  reason = 'Interactive 2D Topology View (WebGL fallback active)',
}) => {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const mapX = (x: number) => ((x + 15) / 30) * 860 + 20;
  const mapY = (z: number) => ((z + 12) / 24) * 420 + 20;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl bg-[#040a18]">
      <div className="border-b border-cyan-500/20 px-4 py-2 font-mono text-[11px] text-cyan-300/80">
        {reason}
      </div>
      <svg viewBox="0 0 900 460" className="h-full w-full">
        {edges.map((e) => {
          const s = nodeMap.get(e.source_id);
          const t = nodeMap.get(e.target_id);
          if (!s || !t) return null;
          const highlighted = selectedNodeId === s.id || selectedNodeId === t.id;
          return (
            <line
              key={e.id}
              x1={mapX(s.x)}
              y1={mapY(s.z)}
              x2={mapX(t.x)}
              y2={mapY(t.z)}
              stroke={highlighted ? '#22D3EE' : 'rgba(56,189,248,0.28)'}
              strokeWidth={highlighted ? 2.4 : 1.1}
            />
          );
        })}
        {nodes.map((n) => {
          const st = statusOverrides?.[n.code] || n.status;
          const stColor = STATUS_COLORS[st]?.hex || '#10B981';
          const isSel = selectedNodeId === n.id;
          const cx = mapX(n.x);
          const cy = mapY(n.z);
          return (
            <g
              key={n.id}
              transform={`translate(${cx}, ${cy})`}
              className="cursor-pointer"
              onClick={() => onSelectNode(n.id)}
            >
              <circle r={isSel ? 18 : 13} fill={stColor} opacity={0.18} />
              <circle
                r={isSel ? 11 : 8}
                fill={SECTOR_META[n.sector].color}
                stroke={stColor}
                strokeWidth={isSel ? 3 : 2}
              />
              <text
                y={22}
                textAnchor="middle"
                fill="#E2E8F0"
                fontSize="10"
                fontFamily="monospace"
              >
                {n.code}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface BoundaryState {
  hasError: boolean;
}

export class WebGLErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  BoundaryState
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }
  componentDidCatch() {
    // Graceful fallback handled by state
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}
