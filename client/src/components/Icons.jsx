const base = { viewBox: '0 0 24 24', fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };

export const IconClock = props => (
  <svg {...base} {...props}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
);
export const IconHome = props => (
  <svg {...base} {...props}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
);
export const IconDumbbell = props => (
  <svg {...base} {...props}><path d="M6.5 6.5h11v11h-11z" /><path d="M2 12h4M18 12h4M12 2v4M12 18v4" /></svg>
);
export const IconChart = props => (
  <svg {...base} {...props}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
);
export const IconApple = props => (
  <svg {...base} {...props}><path d="M18 8h1a4 4 0 0 1 0 8h-1" /><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" /><line x1="6" y1="1" x2="6" y2="4" /><line x1="10" y1="1" x2="10" y2="4" /><line x1="14" y1="1" x2="14" y2="4" /></svg>
);
export const IconBrain = props => (
  <svg {...base} {...props}><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18" /></svg>
);
export const IconTrend = props => (
  <svg {...base} {...props}><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></svg>
);
export const IconChevronDown = props => (
  <svg {...base} {...props}><polyline points="6 9 12 15 18 9" /></svg>
);
export const IconPlus = props => (
  <svg {...base} {...props}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
);
export const IconChevronLeft = props => (
  <svg {...base} {...props}><polyline points="15 18 9 12 15 6" /></svg>
);
export const IconChevronRight = props => (
  <svg {...base} {...props}><polyline points="9 18 15 12 9 6" /></svg>
);
