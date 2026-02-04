import { memo, useState, useEffect, ReactNode } from 'react';

interface CollapsibleSectionProps {
  title: string;
  children: ReactNode;
  defaultCollapsed?: boolean;
  storageKey?: string; // For persisting collapsed state
  badge?: ReactNode; // Optional badge (count, status, etc.)
  className?: string;
}

/**
 * Collapsible section component for mobile-optimized layouts
 * Saves collapse state to localStorage when storageKey is provided
 */
export const CollapsibleSection = memo<CollapsibleSectionProps>(({
  title,
  children,
  defaultCollapsed = false,
  storageKey,
  badge,
  className = ''
}) => {
  // Load initial state from localStorage if available
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (storageKey && typeof window !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved !== null) {
        return saved === 'true';
      }
    }
    return defaultCollapsed;
  });

  // Save state to localStorage when it changes
  useEffect(() => {
    if (storageKey && typeof window !== 'undefined') {
      localStorage.setItem(storageKey, String(isCollapsed));
    }
  }, [isCollapsed, storageKey]);

  const toggleCollapsed = () => {
    setIsCollapsed(prev => !prev);
  };

  return (
    <div className={`bg-gray-800 border border-gray-700 rounded-lg overflow-hidden ${className}`}>
      {/* Header - Always visible, clickable to expand/collapse */}
      <button
        onClick={toggleCollapsed}
        className="w-full px-4 py-3 flex items-center justify-between bg-gray-800 hover:bg-gray-700 transition-colors duration-200 touch-manipulation"
        aria-expanded={!isCollapsed}
        aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${title}`}
      >
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          {badge && <span>{badge}</span>}
        </div>

        {/* Chevron icon */}
        <svg
          className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${
            isCollapsed ? '' : 'rotate-180'
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Content - Hidden when collapsed */}
      {!isCollapsed && (
        <div className="px-4 py-3 border-t border-gray-700">
          {children}
        </div>
      )}
    </div>
  );
});

CollapsibleSection.displayName = 'CollapsibleSection';
