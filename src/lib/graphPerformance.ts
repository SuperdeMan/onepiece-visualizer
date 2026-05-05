export interface GraphPerformanceInput {
  nodeCount: number;
  linkCount: number;
}

export interface GraphPerformanceProfile {
  mode: 'rich' | 'dense';
  showLinkLabels: boolean;
  enableNodeShadow: boolean;
  alphaDecay: number;
  velocityDecay: number;
  chargeStrength: number;
  chargeDistanceMax: number;
  linkDistance: number;
  preTickCount: number;
}

export function getGraphPerformanceProfile({ nodeCount, linkCount }: GraphPerformanceInput): GraphPerformanceProfile {
  const isDense = nodeCount >= 120 || linkCount >= 360;

  if (isDense) {
    return {
      mode: 'dense',
      showLinkLabels: false,
      enableNodeShadow: false,
      alphaDecay: 0.055,
      velocityDecay: 0.5,
      chargeStrength: -520,
      chargeDistanceMax: 360,
      linkDistance: 115,
      preTickCount: 160,
    };
  }

  return {
    mode: 'rich',
    showLinkLabels: true,
    enableNodeShadow: true,
    alphaDecay: 0.028,
    velocityDecay: 0.4,
    chargeStrength: -1000,
    chargeDistanceMax: 500,
    linkDistance: 150,
    preTickCount: 0,
  };
}
