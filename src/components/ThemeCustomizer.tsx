/**
 * ThemeCustomizer Component
 * 
 * Provides UI for customizing dashboard theme (accent colors, presets).
 * Displays preset color swatches and custom color inputs.
 * Shows live preview of selected colors.
 * 
 * @example
 * ```tsx
 * <ThemeCustomizer />
 * ```
 */

import { useTheme, THEME_PRESETS, ThemePreset } from '../hooks/useTheme';

export function ThemeCustomizer() {
  const { theme, applyPreset, updateAccentColor, resetTheme } = useTheme();
  
  const handlePresetClick = (preset: ThemePreset) => {
    applyPreset(preset);
  };
  
  const handleCustomColorChange = (
    type: 'primary' | 'secondary',
    value: string
  ) => {
    const newPrimary = type === 'primary' ? value : theme.accentColor.primary;
    const newSecondary = type === 'secondary' ? value : theme.accentColor.secondary;
    updateAccentColor(newPrimary, newSecondary);
  };
  
  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-white">Accent Color</h3>
        <button
          onClick={resetTheme}
          className="text-xs text-gray-400 hover:text-white transition-colors"
          title="Reset to default (Cyan)"
        >
          Reset
        </button>
      </div>
      
      {/* Preset Swatches */}
      <div className="space-y-2">
        <div className="text-xs text-gray-400">Presets:</div>
        <div className="grid grid-cols-4 gap-2">
          {Object.entries(THEME_PRESETS).map(([key, preset]) => (
            <button
              key={key}
              onClick={() => handlePresetClick(key as ThemePreset)}
              className={`
                group relative h-12 rounded-lg overflow-hidden
                border-2 transition-all
                ${theme.preset === key
                  ? 'border-white scale-105'
                  : 'border-gray-600 hover:border-gray-400'
                }
              `}
              title={preset.name}
            >
              {/* Gradient background */}
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(135deg, ${preset.primary} 0%, ${preset.secondary} 100%)`
                }}
              />
              
              {/* Checkmark for active preset */}
              {theme.preset === key && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                  <span className="text-white text-lg">✓</span>
                </div>
              )}
              
              {/* Tooltip on hover */}
              <div className="absolute bottom-0 left-0 right-0 bg-black/80 text-white text-[10px] py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {preset.name}
              </div>
            </button>
          ))}
        </div>
      </div>
      
      {/* Custom Colors */}
      <div className="space-y-3 pt-2 border-t border-gray-700">
        <div className="text-xs text-gray-400">Custom Colors:</div>
        
        {/* Primary Color */}
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-300 w-20">Primary:</label>
          <input
            type="color"
            value={theme.accentColor.primary}
            onChange={(e) => handleCustomColorChange('primary', e.target.value)}
            className="h-8 w-16 rounded cursor-pointer border border-gray-600"
          />
          <input
            type="text"
            value={theme.accentColor.primary}
            onChange={(e) => handleCustomColorChange('primary', e.target.value)}
            className="flex-1 px-2 py-1 text-sm bg-gray-700 text-white rounded border border-gray-600 focus:border-gray-400 focus:outline-none"
            placeholder="#06b6d4"
          />
        </div>
        
        {/* Secondary Color */}
        <div className="flex items-center gap-3">
          <label className="text-sm text-gray-300 w-20">Secondary:</label>
          <input
            type="color"
            value={theme.accentColor.secondary}
            onChange={(e) => handleCustomColorChange('secondary', e.target.value)}
            className="h-8 w-16 rounded cursor-pointer border border-gray-600"
          />
          <input
            type="text"
            value={theme.accentColor.secondary}
            onChange={(e) => handleCustomColorChange('secondary', e.target.value)}
            className="flex-1 px-2 py-1 text-sm bg-gray-700 text-white rounded border border-gray-600 focus:border-gray-400 focus:outline-none"
            placeholder="#0e7490"
          />
        </div>
      </div>
      
      {/* Preview */}
      <div className="space-y-2 pt-2 border-t border-gray-700">
        <div className="text-xs text-gray-400">Preview:</div>
        <div className="space-y-2">
          {/* Gradient preview */}
          <div
            className="h-16 rounded-lg"
            style={{
              background: `linear-gradient(135deg, ${theme.accentColor.primary} 0%, ${theme.accentColor.secondary} 100%)`
            }}
          />
          
          {/* Sample UI elements */}
          <div className="flex gap-2">
            <button
              className="flex-1 px-3 py-2 rounded text-sm font-medium text-white transition-colors"
              style={{
                backgroundColor: theme.accentColor.primary,
              }}
            >
              Primary
            </button>
            <button
              className="flex-1 px-3 py-2 rounded text-sm font-medium text-white transition-colors"
              style={{
                backgroundColor: theme.accentColor.secondary,
              }}
            >
              Secondary
            </button>
          </div>
        </div>
      </div>
      
      {/* Info */}
      <div className="text-xs text-gray-500 pt-2">
        Accent colors are applied throughout the dashboard (buttons, badges, links, etc.)
      </div>
    </div>
  );
}
