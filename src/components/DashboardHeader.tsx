import { memo } from 'react';
import { ConnectionHealthIndicator } from './ConnectionHealthIndicator';

type ConnectionHealth = 'healthy' | 'degraded' | 'disconnected';
type GatewayStatus = 'unknown' | 'healthy' | 'offline';

interface DashboardHeaderProps {
  connectionHealth: ConnectionHealth;
  consecutiveFailures: number;
  lastUpdate: Date | null;
  gatewayStatus: GatewayStatus;
  secondsUntilRefresh: number;
  isRefreshing: boolean;
  refreshInterval: number;
  onRefresh: () => void;
  onOpenSettings: () => void;
  onOpenSearch: () => void;
  onOpenHelp: () => void;
  onToggleSidebar: () => void;
}

export const DashboardHeader = memo<DashboardHeaderProps>(({
  connectionHealth,
  consecutiveFailures,
  lastUpdate,
  gatewayStatus,
  secondsUntilRefresh,
  isRefreshing,
  refreshInterval,
  onRefresh,
  onOpenSettings,
  onOpenSearch,
  onOpenHelp,
  onToggleSidebar,
}) => {
  return (
    <header
      className="bg-gray-900/80 backdrop-blur-sm border-b border-gray-800 px-4 md:px-6 py-3 sticky top-0 z-30"
      role="banner"
    >
      <div className="flex items-center justify-between gap-4">
        {/* Left: Toggle + Brand */}
        <div className="flex items-center gap-3">
          {/* Mobile sidebar toggle */}
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
            aria-label="Toggle navigation"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-cyan-500/20">
              AO
            </div>
            <div>
              <h1 className="text-base font-bold text-white leading-tight">
                Agent Orchestrator
              </h1>
              <div className="text-[10px] text-gray-500 hidden sm:block">
                Autonomous build system
              </div>
            </div>
          </div>
        </div>

        {/* Right: Status + Actions */}
        <div className="flex items-center gap-2 md:gap-3">
          {/* Connection health (desktop) */}
          {lastUpdate && (
            <div className="hidden lg:flex items-center gap-3">
              <ConnectionHealthIndicator
                health={connectionHealth}
                consecutiveFailures={consecutiveFailures}
                lastUpdate={lastUpdate}
              />
              <div className="text-right">
                <div className="text-[11px] text-gray-500 flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    gatewayStatus === 'healthy' ? 'bg-emerald-400'
                      : gatewayStatus === 'offline' ? 'bg-red-400'
                      : 'bg-gray-500'
                  }`} />
                  {gatewayStatus === 'healthy' ? 'Connected' : gatewayStatus === 'offline' ? 'Offline' : 'Checking...'}
                </div>
                <div className="text-[10px] text-gray-600">
                  {refreshInterval === 0 ? 'Manual refresh' : (
                    isRefreshing ? 'Refreshing...' : `${secondsUntilRefresh}s`
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Gateway status dot (mobile) */}
          <div className="lg:hidden">
            <span className={`block w-2.5 h-2.5 rounded-full ${
              gatewayStatus === 'healthy' ? 'bg-emerald-400'
                : gatewayStatus === 'offline' ? 'bg-red-400'
                : 'bg-gray-500'
            }`} title={`Gateway ${gatewayStatus}`} />
          </div>

          {/* Search button */}
          <button
            onClick={onOpenSearch}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
            title="Search (⌘⇧F)"
            aria-label="Search"
          >
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>

          {/* Help button (desktop only) */}
          <button
            onClick={onOpenHelp}
            className="hidden md:block p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
            title="Help"
            aria-label="Help"
          >
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>

          {/* Settings */}
          <button
            onClick={onOpenSettings}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
            title="Settings"
            aria-label="Settings"
          >
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>

          {/* Refresh */}
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="p-2 text-gray-400 hover:text-cyan-400 hover:bg-gray-800 disabled:text-gray-600 rounded-lg transition-colors"
            title="Refresh"
            aria-label="Refresh"
          >
            <svg className={`w-4.5 h-4.5 ${isRefreshing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
});

DashboardHeader.displayName = 'DashboardHeader';
