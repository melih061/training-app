const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' };

export const IconClock = props => (
  <svg {...base} {...props}><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" /></svg>
);
export const IconHome = props => (
  <svg {...base} {...props}>
    <rect x="3" y="3" width="7" height="7" rx="2" />
    <rect x="14" y="3" width="7" height="7" rx="2" />
    <rect x="3" y="14" width="7" height="7" rx="2" />
    <rect x="14" y="14" width="7" height="7" rx="2" />
  </svg>
);
export const IconDumbbell = props => (
  <svg {...base} {...props}><path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12" /></svg>
);
export const IconTrend = props => (
  <svg {...base} {...props}><path d="M4 19V5M4 19h16M8 14l3-4 4 2 4-6" /></svg>
);
export const IconApple = props => (
  <svg {...base} {...props}><circle cx="12" cy="12" r="8" /><path d="M12 8v8M8 12h8" /></svg>
);
export const IconBrain = props => (
  <svg {...base} {...props}><path d="M5 19V5h14v14H5Zm4-9h6m-6 4h4" /></svg>
);
export const IconChevronDown = props => (
  <svg {...base} {...props}><polyline points="6 9 12 15 18 9" /></svg>
);
export const IconChevronLeft = props => (
  <svg {...base} {...props}><polyline points="15 18 9 12 15 6" /></svg>
);
export const IconChevronRight = props => (
  <svg {...base} {...props}><polyline points="9 18 15 12 9 6" /></svg>
);
export const IconPlus = props => (
  <svg {...base} {...props}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
);
export const IconEdit = props => (
  <svg {...base} {...props}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
);
export const IconCheck = props => (
  <svg {...base} {...props}><polyline points="20 6 9 17 4 12" /></svg>
);
export const IconRefresh = props => (
  <svg {...base} {...props}><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5" /></svg>
);
export const IconTrash = props => (
  <svg {...base} {...props}><path d="M3 6h18M8 6V4h8v2m-7 4v7m4-7v7M5 6l1 14h12l1-14" /></svg>
);
export const IconArrowUp = props => (
  <svg {...base} {...props}><polyline points="18 15 12 9 6 15" /></svg>
);
export const IconArrowDown = props => (
  <svg {...base} {...props}><polyline points="6 9 12 15 18 9" /></svg>
);
export const IconX = props => (
  <svg {...base} {...props}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
);
export const IconCalendar = props => (
  <svg {...base} {...props}>
    <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
    <line x1="8" y1="2.5" x2="8" y2="6.5" />
    <line x1="16" y1="2.5" x2="16" y2="6.5" />
    <line x1="3" y1="9.5" x2="21" y2="9.5" />
  </svg>
);
export const IconBolt = props => (
  <svg {...base} {...props}><path d="M13 2L4.5 13.5H12L11 22l8.5-11.5H12L13 2z" /></svg>
);
export const IconUser = props => (
  <svg {...base} {...props}>
    <circle cx="12" cy="8.5" r="4" />
    <path d="M4.5 20.2c1.6-3.7 4.4-5.2 7.5-5.2s5.9 1.5 7.5 5.2" />
  </svg>
);
export const IconCamera = props => (
  <svg {...base} {...props}>
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);
export const IconBarcode = props => (
  <svg {...base} {...props}>
    <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
    <line x1="7" y1="9" x2="7" y2="15" />
    <line x1="11" y1="9" x2="11" y2="15" />
    <line x1="14.5" y1="9" x2="14.5" y2="15" />
    <line x1="17.5" y1="9" x2="17.5" y2="15" />
  </svg>
);
export const IconSearch = props => (
  <svg {...base} {...props}>
    <circle cx="11" cy="11" r="7" />
    <line x1="20" y1="20" x2="16.2" y2="16.2" />
  </svg>
);
export const IconMapPin = props => (
  <svg {...base} {...props}>
    <path d="M21 10c0 6-9 12-9 12s-9-6-9-12a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
export const IconRecord = props => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" {...props}>
    <circle cx="12" cy="12" r="7.5" strokeWidth="1.9" strokeOpacity="0.92" />
    <circle cx="12" cy="12" r="2.9" fill="currentColor" stroke="none" />
  </svg>
);
export const IconPlay = props => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M7 4.5v15l12.5-7.5L7 4.5z" />
  </svg>
);
export const IconHomeFilled = props => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M12 3.2L3.5 10.1a1 1 0 0 0-.4.8V20a1.5 1.5 0 0 0 1.5 1.5H9.2a.8.8 0 0 0 .8-.8v-5.2a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5.2a.8.8 0 0 0 .8.8h4.6a1.5 1.5 0 0 0 1.5-1.5v-9.1a1 1 0 0 0-.4-.8L12 3.2z" />
  </svg>
);
export const IconSpark = props => (
  <svg {...base} {...props}>
    <path d="M12 3l1.9 5.3a2 2 0 0 0 1.2 1.2L20.4 11.4l-5.3 1.9a2 2 0 0 0-1.2 1.2L12 19.8l-1.9-5.3a2 2 0 0 0-1.2-1.2L3.6 11.4l5.3-1.9a2 2 0 0 0 1.2-1.2L12 3z" />
  </svg>
);
export const IconKey = props => (
  <svg {...base} {...props}>
    <circle cx="8" cy="14" r="4" />
    <path d="M11 11l9-9M16 6l3 3M14 8l2 2" />
  </svg>
);
export const IconSend = props => (
  <svg {...base} {...props}>
    <path d="M22 2L11 13" />
    <path d="M22 2l-7 20-4-9-9-4 20-7z" />
  </svg>
);
export const IconDownload = props => (
  <svg {...base} {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);
export const IconUpload = props => (
  <svg {...base} {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);
export const IconRun = props => (
  <svg {...base} {...props}>
    <circle cx="15" cy="4.5" r="2" />
    <path d="M7 11l4-2 3 2.5 3.5-1M11 9l-2 6 4 2 2 4.5M9 15l-4 3" />
  </svg>
);
export const IconArrowUpRight = props => (
  <svg {...base} {...props}>
    <line x1="7" y1="17" x2="17" y2="7" />
    <polyline points="8 7 17 7 17 16" />
  </svg>
);
export const IconDatabase = props => (
  <svg {...base} {...props}>
    <ellipse cx="12" cy="5.5" rx="8" ry="2.8" />
    <path d="M4 5.5v6.5c0 1.55 3.58 2.8 8 2.8s8-1.25 8-2.8V5.5" />
    <path d="M4 12v6.5c0 1.55 3.58 2.8 8 2.8s8-1.25 8-2.8V12" />
  </svg>
);
export const IconFlame = props => (
  <svg {...base} {...props}>
    <path d="M12 2.8c.5 3.2-1.2 4.9-2.2 6.4-.8 1.2-1.3 2.5-.6 3.7-1-.6-1.6-1.8-1.6-3.1C5.9 11.4 5 13.4 5 15.3A7 7 0 0 0 12 22a7 7 0 0 0 7-6.8c0-4.1-2.7-7.7-7-12.4z" />
    <path d="M12 22a3.2 3.2 0 0 0 3.2-3.2c0-1.9-1.4-3.3-3.2-4.8-1.8 1.5-3.2 2.9-3.2 4.8A3.2 3.2 0 0 0 12 22z" />
  </svg>
);
export const IconDrop = props => (
  <svg {...base} {...props}>
    <path d="M12 2.8C9.2 6.8 6 10.6 6 14.5a6 6 0 0 0 12 0c0-3.9-3.2-7.7-6-11.7z" />
    <path d="M9.5 15.2a2.6 2.6 0 0 0 2.2 2.2" />
  </svg>
);
export const IconCube = props => (
  <svg {...base} {...props}>
    <path d="M12 2.8l8.2 4.7v9L12 21.2l-8.2-4.7v-9L12 2.8z" />
    <polyline points="3.8 7.5 12 12.2 20.2 7.5" />
    <line x1="12" y1="12.2" x2="12" y2="21.2" />
  </svg>
);
export const IconTrophy = props => (
  <svg {...base} {...props}>
    <path d="M8 21h8" />
    <path d="M12 17v4" />
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" />
    <path d="M7 6H4.5a1.5 1.5 0 0 0-1.5 1.5v.5A3.5 3.5 0 0 0 6.5 11.5H7.6" />
    <path d="M17 6h2.5A1.5 1.5 0 0 1 21 7.5v.5a3.5 3.5 0 0 1-3.5 3.5h-1.1" />
  </svg>
);
