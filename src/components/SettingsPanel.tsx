import { useState, useEffect } from 'react';
import { ThemeCustomizer } from './ThemeCustomizer';

/**
 * Settings Panel Component
 * 
 * Provides user controls for dashboard behavior:
 * - Auto-refresh interval (5s, 10s, 30s, 60s, off)
 * - Theme customization (accent colors, presets)
 * - Sound notifications toggle
 * - Browser notifications toggle
 * 
 * Settings persist to localStorage
 */

export interface DashboardSettings {
  refreshInterval: number; // milliseconds (0 = disabled)
  theme: 'dark' | 'light';
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  performanceMonitoring?: boolean; // Enable React Profiler
  virtualScrolling?: boolean; // Enable virtualized lists
}

const DEFAULT_SETTINGS: DashboardSettings = {
  refreshInterval: 10000, // 10 seconds
  theme: 'dark',
  soundEnabled: true,
  notificationsEnabled: true,
  performanceMonitoring: false,
  virtualScrolling: false,
};

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsChange: (settings: DashboardSettings) => void;
  /** Function to test alert sound (optional) */
  testAlert?: () => void;
  /** Whether audio API is supported in browser */
  isAudioSupported?: boolean;
}

export function SettingsPanel({ isOpen, onClose, onSettingsChange, testAlert, isAudioSupported = true }: SettingsPanelProps) {
  const [settings, setSettings] = useState<DashboardSettings>(DEFAULT_SETTINGS);

  // Load settings from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('dashboard-settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as DashboardSettings;
        setSettings(parsed);
        onSettingsChange(parsed);
      } catch (err) {
        console.error('Failed to parse saved settings:', err);
      }
    }
  }, [onSettingsChange]);

  // Save settings to localStorage whenever they change
  const updateSettings = (updates: Partial<DashboardSettings>) => {
    const newSettings = { ...settings, ...updates };
    setSettings(newSettings);
    localStorage.setItem('dashboard-settings', JSON.stringify(newSettings));
    onSettingsChange(newSettings);
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop overlay */}
      <div 
        className="fixed inset-0 bg-black bg-opacity-50 z-40"
        onClick={onClose}
      />
      
      {/* Settings modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-gray-800 rounded-lg border border-gray-700 max-w-md w-full max-h-[90vh] overflow-y-auto p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white">⚙️ Dashboard Settings</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors"
              aria-label="Close settings"
            >
              ✕
            </button>
          </div>

          {/* Settings form */}
          <div className="space-y-6">
            {/* Refresh Interval */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Auto-Refresh Interval
              </label>
              <select
                value={settings.refreshInterval}
                onChange={(e) => updateSettings({ refreshInterval: parseInt(e.target.value) })}
                className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
              >
                <option value="5000">5 seconds</option>
                <option value="10000">10 seconds (default)</option>
                <option value="30000">30 seconds</option>
                <option value="60000">1 minute</option>
                <option value="0">Disabled (manual only)</option>
              </select>
              <p className="text-xs text-gray-400 mt-1">
                How often to automatically reload state files
              </p>
            </div>

            {/* Theme Customization */}
            <div className="pt-2 border-t border-gray-700">
              <ThemeCustomizer />
            </div>

            {/* Sound Notifications */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-gray-300">
                  Sound Notifications
                </span>
                <button
                  onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.soundEnabled ? 'bg-cyan-500' : 'bg-gray-600'
                  }`}
                  role="switch"
                  aria-checked={settings.soundEnabled}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <p className="text-xs text-gray-400 mb-2">
                Play alert sound when blockers appear
              </p>
              {testAlert && isAudioSupported && (
                <button
                  onClick={testAlert}
                  className="text-xs bg-gray-700 hover:bg-gray-600 text-cyan-400 px-3 py-1 rounded border border-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400"
                >
                  🔊 Test Sound
                </button>
              )}
              {!isAudioSupported && (
                <p className="text-xs text-yellow-400">
                  ⚠️ Audio not supported in this browser
                </p>
              )}
            </div>

            {/* Browser Notifications */}
            <div>
              <label className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-300">
                  Browser Notifications
                </span>
                <button
                  onClick={() => updateSettings({ notificationsEnabled: !settings.notificationsEnabled })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    settings.notificationsEnabled ? 'bg-cyan-500' : 'bg-gray-600'
                  }`}
                  role="switch"
                  aria-checked={settings.notificationsEnabled}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      settings.notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
              <p className="text-xs text-gray-400 mt-1">
                Show browser notification when blockers appear
              </p>
            </div>

            {/* Performance Settings */}
            <div className="pt-2 border-t border-gray-700">
              <h3 className="text-sm font-semibold text-gray-200 mb-3">Performance</h3>
              
              {/* Performance Monitoring */}
              <div className="mb-4">
                <label className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-300">
                    Performance Monitoring
                  </span>
                  <button
                    onClick={() => updateSettings({ performanceMonitoring: !settings.performanceMonitoring })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      settings.performanceMonitoring ? 'bg-cyan-500' : 'bg-gray-600'
                    }`}
                    role="switch"
                    aria-checked={settings.performanceMonitoring}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        settings.performanceMonitoring ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </label>
                <p className="text-xs text-gray-400 mt-1">
                  Show real-time render performance stats
                </p>
              </div>

              {/* Virtual Scrolling */}
              <div>
                <label className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-300">
                    Virtual Scrolling
                  </span>
                  <button
                    onClick={() => updateSettings({ virtualScrolling: !settings.virtualScrolling })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      settings.virtualScrolling ? 'bg-cyan-500' : 'bg-gray-600'
                    }`}
                    role="switch"
                    aria-checked={settings.virtualScrolling}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        settings.virtualScrolling ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </label>
                <p className="text-xs text-gray-400 mt-1">
                  Optimize rendering for large lists (20+ items)
                </p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-6 pt-6 border-t border-gray-700">
            <button
              onClick={onClose}
              className="w-full bg-cyan-500 hover:bg-cyan-600 text-white font-medium py-2 px-4 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * Hook to load and manage dashboard settings
 */
export function useSettings() {
  const [settings, setSettings] = useState<DashboardSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    const saved = localStorage.getItem('dashboard-settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as DashboardSettings;
        setSettings(parsed);
      } catch (err) {
        console.error('Failed to parse saved settings:', err);
      }
    }
  }, []);

  return settings;
}
