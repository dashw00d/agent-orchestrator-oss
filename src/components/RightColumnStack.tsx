import type { ReactNode } from 'react';

interface RightColumnStackProps {
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  badge?: ReactNode;
  children: ReactNode;
}

export function RightColumnStack({ title, collapsed, onToggle, badge, children }: RightColumnStackProps) {
  return (
    <section className="bg-gray-800/60 border border-gray-700 rounded-lg">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-semibold text-white border-b border-gray-700"
        aria-expanded={!collapsed}
      >
        <div className="flex items-center gap-2">
          <span>{title}</span>
          {badge}
        </div>
        <span className="text-xs text-gray-400">{collapsed ? '▶' : '▼'}</span>
      </button>
      {!collapsed && (
        <div className="p-3 space-y-3">
          {children}
        </div>
      )}
    </section>
  );
}
