import type { Badge } from '../core/Badge';

/** Policy: every regular SVG file carries the same marker. */
export const svgBadge = (): Badge => ({ badge: '[]', tooltip: 'SVG file', propagate: false });
