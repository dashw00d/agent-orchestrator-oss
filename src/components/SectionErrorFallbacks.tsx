import { ReactNode } from 'react';

interface SectionErrorFallbackProps {
  error: Error;
  resetError: () => void;
  sectionName: string;
  icon?: string;
}

/**
 * Generic section error fallback component
 * Displays section-specific error UI with recovery options
 */
function SectionErrorFallback({ error, resetError, sectionName, icon = '⚠️' }: SectionErrorFallbackProps) {
  return (
    <div className="flex items-center justify-center min-h-[400px] p-6">
      <div className="max-w-lg w-full bg-red-950/30 border-2 border-red-500/50 rounded-lg p-6">
        {/* Error Icon */}
        <div className="text-5xl text-center mb-4">{icon}</div>
        
        {/* Error Title */}
        <h3 className="text-2xl font-bold text-red-300 text-center mb-3">
          {sectionName} Failed to Load
        </h3>
        
        {/* Error Message */}
        <div className="bg-gray-900/50 border border-red-500/30 rounded p-3 mb-4">
          <p className="text-red-300 font-mono text-sm break-words">
            {error.message || error.toString()}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center gap-3">
          <button
            onClick={resetError}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Try Again
          </button>
          <button
            onClick={() => window.location.reload()}
            className="bg-gray-700 hover:bg-gray-600 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Reload Page
          </button>
        </div>

        {/* Help Text */}
        <p className="text-center text-gray-400 text-sm mt-4">
          Other sections may still be accessible via the sidebar.
        </p>
      </div>
    </div>
  );
}

/**
 * Overview page error fallback
 */
export function OverviewErrorFallback(error: Error, resetError: () => void): ReactNode {
  return (
    <SectionErrorFallback
      error={error}
      resetError={resetError}
      sectionName="Overview"
      icon="📊"
    />
  );
}

/**
 * Tasks page error fallback
 */
export function TasksErrorFallback(error: Error, resetError: () => void): ReactNode {
  return (
    <SectionErrorFallback
      error={error}
      resetError={resetError}
      sectionName="Tasks"
      icon="📋"
    />
  );
}

/**
 * Sessions page error fallback
 */
export function SessionsErrorFallback(error: Error, resetError: () => void): ReactNode {
  return (
    <SectionErrorFallback
      error={error}
      resetError={resetError}
      sectionName="Sessions"
      icon="🔄"
    />
  );
}

/**
 * Autonomy dashboard error fallback
 */
export function AutonomyErrorFallback(error: Error, resetError: () => void): ReactNode {
  return (
    <SectionErrorFallback
      error={error}
      resetError={resetError}
      sectionName="Autonomy Dashboard"
      icon="🤖"
    />
  );
}

/**
 * Config page error fallback
 */
export function ConfigErrorFallback(error: Error, resetError: () => void): ReactNode {
  return (
    <SectionErrorFallback
      error={error}
      resetError={resetError}
      sectionName="Configuration"
      icon="⚙️"
    />
  );
}
