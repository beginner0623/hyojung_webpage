export function normalizeAngle(angle: number) {
  return ((angle % 360) + 360) % 360;
}

export function shortestArc(angle: number) {
  const normalized = normalizeAngle(angle);
  return normalized > 180 ? normalized - 360 : normalized;
}

export function getDialPhotoPosition(index: number, total: number, rotation: number) {
  const step = 360 / total;
  const normalizedAngle = shortestArc(index * step + rotation);
  const relativeIndex = normalizedAngle / step;
  const distance = Math.abs(relativeIndex);
  const clampedRelative = Math.max(-4.5, Math.min(4.5, relativeIndex));
  const x = clampedRelative * 152;
  const y = Math.min(distance * 3, 12);
  const frontness = Math.max(0, 1 - distance / 4.8);
  const scale = 1 - Math.min(distance * 0.026, 0.12);
  const opacity = 0.98 - Math.min(distance * 0.11, 0.52);

  return {
    angle: normalizedAngle,
    relativeIndex,
    distance,
    x,
    y,
    scale,
    opacity,
    zIndex: Math.round((frontness + 0.2) * 100),
    isFront: distance < 0.55,
    isNear: distance <= 2.2,
    isVisible: distance <= 4.2,
  };
}

export function getCircularDistance(index: number, activeIndex: number, total: number) {
  const rawDistance = Math.abs(index - activeIndex);
  return Math.min(rawDistance, total - rawDistance);
}

export function formatDisplayDate(date: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(date));
}
