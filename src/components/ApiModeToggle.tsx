/**
 * Connection Settings Component
 * Single local mode: configure Gateway + workspace path
 */

import { useState, useEffect } from 'react';
import { setConfig, testConnection } from '../utils/apiClient';

export default function ApiModeToggle() {
  const [isOpen, setIsOpen] = useState(false);
  const [gatewayUrl, setGatewayUrl] = useState('/api/gateway');
  const [gatewayToken, setGatewayToken] = useState('');
  const [workspacePath, setWorkspacePath] = useState('~/.openclaw/workspace');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; error?: string } | null>(null);

  useEffect(() => {
    // Load saved config
    const stored = localStorage.getItem('agent-orchestrator-config');
    if (stored) {
      try {
        const config = JSON.parse(stored);
        if (config.gatewayUrl) setGatewayUrl(config.gatewayUrl);
        if (config.gatewayToken !== undefined && config.gatewayToken !== null) setGatewayToken(config.gatewayToken);
        if (config.workspacePath) setWorkspacePath(config.workspacePath);
      } catch {
        // Ignore parsing errors
      }
    }
  }, []);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    
    // Save config first
    setConfig({
      gatewayUrl,
      gatewayToken: gatewayToken ? gatewayToken : null,
      workspacePath,
    });

    const result = await testConnection();
    setTestResult(result);
    setTesting(false);
  };

  const handleSaveConfig = () => {
    setConfig({
      gatewayUrl,
      gatewayToken: gatewayToken ? gatewayToken : null,
      workspacePath,
    });
    setTestResult(null);
    alert('Configuration saved.');
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg bg-gray-800 hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-400"
        aria-label="Toggle connection settings"
      >
        <span className="text-xs font-mono uppercase tracking-wider text-gray-400">
          local
        </span>
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-gray-800 rounded-lg shadow-lg border border-gray-700 p-4 z-50">
          <div className="space-y-4">
            <div>
              <label htmlFor="gateway-url" className="block text-sm font-medium text-gray-300 mb-2">
                Gateway URL
              </label>
              <input
                id="gateway-url"
                type="text"
                value={gatewayUrl}
                onChange={(e) => setGatewayUrl(e.target.value)}
                placeholder="/api/gateway"
                className="w-full px-3 py-2 bg-gray-900 text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400 text-sm"
              />
            </div>

            <div>
              <label htmlFor="workspace-path" className="block text-sm font-medium text-gray-300 mb-2">
                Workspace Path
              </label>
              <input
                id="workspace-path"
                type="text"
                value={workspacePath}
                onChange={(e) => setWorkspacePath(e.target.value)}
                placeholder="~/.openclaw/workspace"
                className="w-full px-3 py-2 bg-gray-900 text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400 text-sm"
              />
              <p className="mt-1 text-xs text-gray-400">
                Used for local workspace file I/O
              </p>
            </div>

            <div>
              <label htmlFor="gateway-token" className="block text-sm font-medium text-gray-300 mb-2">
                Gateway Token (optional)
              </label>
              <input
                id="gateway-token"
                type="password"
                value={gatewayToken}
                onChange={(e) => setGatewayToken(e.target.value)}
                placeholder="your-gateway-token"
                className="w-full px-3 py-2 bg-gray-900 text-white rounded-lg border border-gray-700 focus:outline-none focus:ring-2 focus:ring-cyan-400 text-sm"
              />
              <p className="mt-1 text-xs text-gray-400">
                Leave empty if gateway doesn't require authentication
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleTestConnection}
                disabled={testing}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                {testing ? 'Testing...' : 'Test Connection'}
              </button>
              <button
                onClick={handleSaveConfig}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition-colors text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
              >
                Save Config
              </button>
            </div>

            {testResult && (
              <div
                className={`p-3 rounded-lg text-sm ${
                  testResult.ok
                    ? 'bg-green-900/30 border border-green-500 text-green-400'
                    : 'bg-red-900/30 border border-red-500 text-red-400'
                }`}
              >
                {testResult.ok ? (
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Connection successful!</span>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="font-medium">Connection failed</span>
                    </div>
                    <p className="text-xs">{testResult.error}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
