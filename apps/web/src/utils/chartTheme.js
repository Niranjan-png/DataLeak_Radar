/**
 * Shared Recharts styling so every chart in the console reads as one system.
 * Yellow marks the primary series; severity colours appear only where a series means severity.
 */
export const CHART_COLORS = Object.freeze({
  accent: '#F5E900',
  bone: '#F5F5F0',
  steel: '#9DB8D6',
  grid: '#232323',
  axis: '#707070',
  cursor: 'rgba(245, 233, 0, 0.06)',
});

export const SEVERITY_COLORS = Object.freeze({
  CRITICAL: '#FF4545',
  HIGH: '#FF8A35',
  MEDIUM: '#EACD42',
  LOW: '#78C98A',
});

// Categories are not severities: a restrained yellow → bone → grey ramp keeps them distinct.
export const CATEGORY_COLORS = Object.freeze({
  CREDENTIALS: '#F5E900',
  PII: '#F5F5F0',
  FINANCIAL: '#A3A3A3',
  CONFIDENTIAL: '#5C5C5C',
});

export const AXIS_TICK = Object.freeze({
  fill: CHART_COLORS.axis,
  fontSize: 11,
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
});

export const CHART_TOOLTIP_STYLE = Object.freeze({
  backgroundColor: '#111111',
  border: '1px solid #3A3A3A',
  borderRadius: '3px',
  fontSize: '12px',
  color: '#F5F5F0',
  boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
});

export const CHART_TOOLTIP_LABEL_STYLE = Object.freeze({
  color: '#A3A3A3',
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
  fontSize: '11px',
  marginBottom: 4,
});
