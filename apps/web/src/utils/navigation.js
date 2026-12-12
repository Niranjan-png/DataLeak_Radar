import {
  BarChart3,
  Database,
  FileWarning,
  LayoutDashboard,
  ScanSearch,
  ScrollText,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';

export const NAV_GROUPS = [
  {
    label: 'Monitoring',
    items: [
      {
        label: 'Overview',
        to: '/overview',
        icon: LayoutDashboard,
        keywords: ['dashboard', 'home', 'summary'],
      },
      {
        label: 'Data Sources',
        to: '/sources',
        icon: Database,
        keywords: ['upload', 'github', 'files', 'repos'],
      },
      {
        label: 'Scan Center',
        to: '/scans',
        icon: ScanSearch,
        keywords: ['jobs', 'queue', 'progress'],
      },
    ],
  },
  {
    label: 'Security Operations',
    items: [
      {
        label: 'Findings',
        to: '/findings',
        icon: ShieldAlert,
        keywords: ['secrets', 'leaks', 'pii', 'risk'],
      },
      {
        label: 'Incident Center',
        to: '/incidents',
        icon: FileWarning,
        keywords: ['investigate', 'remediation'],
      },
      {
        label: 'Analytics',
        to: '/analytics',
        icon: BarChart3,
        keywords: ['trends', 'charts', 'metrics'],
      },
    ],
  },
  {
    label: 'Governance',
    items: [
      {
        label: 'Audit Logs',
        to: '/audit-logs',
        icon: ScrollText,
        keywords: ['events', 'trail', 'compliance'],
      },
      {
        label: 'Team Management',
        to: '/team',
        icon: Users,
        keywords: ['members', 'roles', 'invitations'],
      },
      {
        label: 'Settings',
        to: '/settings',
        icon: Settings,
        keywords: ['organization', 'profile', 'security'],
      },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
