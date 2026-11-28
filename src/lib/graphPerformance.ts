export function getGraphPerformanceProfile({
  nodeCount,
  linkCount,
}: {
  nodeCount: number;
  linkCount: number;
}) {
  const dense = nodeCount >= 120 || linkCount >= 360;
  return {
    mode: dense ? 'dense' : 'rich',
    initialTicks: dense ? 38 : 24,
    updateTicks: 5,
    desktopPortraits: dense ? 45 : nodeCount,
    mobilePortraits: dense ? 24 : nodeCount,
  };
}
