/**
 * Custom hook for managing dashboard theme (accent color, dark/light mode)
 * 
 * Provides theme configuration with customizable accent colors.
 * Persists theme preferences to localStorage.
 * Applies CSS custom properties to document root for global theming.
 * 
 * @example
 * ```tsx
 * const { theme, updateAccentColor, resetTheme } = useTheme();
 * 
 * // Change accent color
 * updateAccentColor('#8b5cf6'); // Purple
 * 
 * // Reset to default
 * resetTheme();
 * ```
 */

import { useEffect, useState } from 'react';

/**
 * Predefined theme presets for quick selection
 */
export const THEME_PRESETS = {
  cyan: { name: 'Cyan (Default)', primary: '#06b6d4', secondary: '#0e7490' },
  purple: { name: 'Purple', primary: '#8b5cf6', secondary: '#6d28d9' },
  green: { name: 'Green', primary: '#10b981', secondary: '#059669' },
  blue: { name: 'Blue', primary: '#3b82f6', secondary: '#1d4ed8' },
  pink: { name: 'Pink', primary: '#ec4899', secondary: '#be185d' },
  orange: { name: 'Orange', primary: '#f97316', secondary: '#c2410c' },
  red: { name: 'Red', primary: '#ef4444', secondary: '#b91c1c' },
  yellow: { name: 'Yellow', primary: '#eab308', secondary: '#a16207' },
} as const;

export type ThemePreset = keyof typeof THEME_PRESETS;

export interface ThemeColors {
  primary: string;
  secondary: string;
}

export interface Theme {
  mode: 'dark' | 'light';
  accentColor: ThemeColors;
  preset?: ThemePreset;
}

const STORAGE_KEY = 'agent-orchestrator-theme';

const DEFAULT_THEME: Theme = {
  mode: 'dark',
  accentColor: THEME_PRESETS.cyan,
  preset: 'cyan',
};

/**
 * Apply theme to document by setting CSS custom properties
 */
function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  
  // Apply accent colors
  root.style.setProperty('--color-primary', theme.accentColor.primary);
  root.style.setProperty('--color-secondary', theme.accentColor.secondary);
  
  // Apply mode (dark/light)
  if (theme.mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

/**
 * Load theme from localStorage or return default
 */
function loadTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_THEME;
    
    const parsed = JSON.parse(stored);
    
    // Validate structure
    if (!parsed.mode || !parsed.accentColor?.primary || !parsed.accentColor?.secondary) {
      console.warn('Invalid theme in localStorage, using default');
      return DEFAULT_THEME;
    }
    
    return parsed;
  } catch (error) {
    console.error('Failed to load theme:', error);
    return DEFAULT_THEME;
  }
}

/**
 * Save theme to localStorage
 */
function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  } catch (error) {
    console.error('Failed to save theme:', error);
  }
}

/**
 * Custom hook for theme management
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(loadTheme);
  
  // Apply theme on mount and when it changes
  useEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
  }, [theme]);
  
  /**
   * Update accent color with custom colors
   */
  const updateAccentColor = (primary: string, secondary: string) => {
    setTheme(prev => ({
      ...prev,
      accentColor: { primary, secondary },
      preset: undefined, // Custom color, no preset
    }));
  };
  
  /**
   * Apply a theme preset
   */
  const applyPreset = (preset: ThemePreset) => {
    setTheme(prev => ({
      ...prev,
      accentColor: THEME_PRESETS[preset],
      preset,
    }));
  };
  
  /**
   * Toggle dark/light mode
   */
  const toggleMode = () => {
    setTheme(prev => ({
      ...prev,
      mode: prev.mode === 'dark' ? 'light' : 'dark',
    }));
  };
  
  /**
   * Reset to default theme
   */
  const resetTheme = () => {
    setTheme(DEFAULT_THEME);
  };
  
  return {
    theme,
    updateAccentColor,
    applyPreset,
    toggleMode,
    resetTheme,
  };
}
