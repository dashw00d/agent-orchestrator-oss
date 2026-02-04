import { useCallback, useRef } from 'react';

interface UseTabNavigationOptions<T extends string> {
  tabs: T[];
  activeTab: T;
  setActiveTab: (tab: T) => void;
}

/**
 * Hook for keyboard navigation in tab interfaces
 * Implements ARIA tab pattern with arrow key navigation
 * 
 * @param options Tab navigation configuration
 * @returns Object with keyboard event handler
 */
export function useTabNavigation<T extends string>({
  tabs,
  activeTab,
  setActiveTab,
}: UseTabNavigationOptions<T>) {
  const tabRefs = useRef<Map<T, HTMLElement>>(new Map());

  /**
   * Focus a specific tab element
   */
  const focusTab = useCallback((tab: T) => {
    const element = tabRefs.current.get(tab);
    if (element) {
      element.focus();
    }
  }, []);

  /**
   * Handle keyboard navigation
   */
  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    const currentIndex = tabs.indexOf(activeTab);
    let nextIndex = currentIndex;

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        // Move to previous tab (wrap around to end)
        event.preventDefault();
        nextIndex = currentIndex === 0 ? tabs.length - 1 : currentIndex - 1;
        setActiveTab(tabs[nextIndex]);
        focusTab(tabs[nextIndex]);
        break;

      case 'ArrowRight':
      case 'ArrowDown':
        // Move to next tab (wrap around to start)
        event.preventDefault();
        nextIndex = currentIndex === tabs.length - 1 ? 0 : currentIndex + 1;
        setActiveTab(tabs[nextIndex]);
        focusTab(tabs[nextIndex]);
        break;

      case 'Home':
        // Move to first tab
        event.preventDefault();
        setActiveTab(tabs[0]);
        focusTab(tabs[0]);
        break;

      case 'End':
        // Move to last tab
        event.preventDefault();
        setActiveTab(tabs[tabs.length - 1]);
        focusTab(tabs[tabs.length - 1]);
        break;
    }
  }, [activeTab, tabs, setActiveTab, focusTab]);

  /**
   * Register a tab element for focus management
   */
  const registerTab = useCallback((tab: T, element: HTMLElement | null) => {
    if (element) {
      tabRefs.current.set(tab, element);
    } else {
      tabRefs.current.delete(tab);
    }
  }, []);

  return {
    handleKeyDown,
    registerTab,
  };
}
