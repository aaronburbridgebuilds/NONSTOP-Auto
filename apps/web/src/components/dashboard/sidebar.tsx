'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const navigation = [
  { name: 'Dashboard', href: '/', icon: 'LayoutDashboard' },
  { name: 'Contacts', href: '/contacts', icon: 'Users' },
  { name: 'Pipelines', href: '/pipelines', icon: 'Kanban' },
  { name: 'Messaging', href: '/messaging', icon: 'MessageSquare' },
  { name: 'Calendar', href: '/calendar', icon: 'Calendar' },
  { name: 'Workflows', href: '/workflows', icon: 'GitBranch' },
  { name: 'Campaigns', href: '/campaigns', icon: 'Megaphone' },
  { name: 'Funnels', href: '/funnels', icon: 'Filter' },
  { name: 'Voice AI', href: '/settings', icon: 'Phone' },
  { name: 'Integrations', href: '/integrations', icon: 'Plug' },
  { name: 'Analytics', href: '/analytics', icon: 'BarChart3' },
  { name: 'Settings', href: '/settings', icon: 'Settings' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex flex-col w-64 bg-gray-900 text-white min-h-screen">
      <div className="flex items-center h-16 px-6 border-b border-gray-800">
        <h1 className="text-xl font-bold">
          <span className="text-brand-500">NONSTOP</span> Auto
        </h1>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navigation.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors',
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              )}
            >
              <span className="mr-3 text-lg">
                {item.icon === 'LayoutDashboard' && '📊'}
                {item.icon === 'Users' && '👥'}
                {item.icon === 'Kanban' && '📋'}
                {item.icon === 'MessageSquare' && '💬'}
                {item.icon === 'Calendar' && '📅'}
                {item.icon === 'GitBranch' && '⚙️'}
                {item.icon === 'Megaphone' && '📢'}
                {item.icon === 'Filter' && '🔽'}
                {item.icon === 'Phone' && '📞'}
                {item.icon === 'Plug' && '🔌'}
                {item.icon === 'BarChart3' && '📈'}
                {item.icon === 'Settings' && '⚙️'}
              </span>
              {item.name}
            </Link>
          );
        })}
      </nav>
      <div className="px-4 py-3 border-t border-gray-800">
        <p className="text-xs text-gray-500">v0.1.0 — AI-Powered Automation</p>
      </div>
    </aside>
  );
}
