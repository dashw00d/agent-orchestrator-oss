import { useState, useEffect, useCallback } from 'react';

interface DirEntry {
  name: string;
  path: string;
}

interface BrowseResult {
  current: string;
  parent: string;
  dirs: DirEntry[];
}

interface FolderPickerProps {
  value: string;
  onChange: (path: string) => void;
  placeholder?: string;
}

export function FolderPicker({ value, onChange, placeholder }: FolderPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [browsePath, setBrowsePath] = useState('~');
  const [dirs, setDirs] = useState<DirEntry[]>([]);
  const [parent, setParent] = useState<string>('~');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const browse = useCallback(async (targetPath: string) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/workspace/browse-dirs?path=${encodeURIComponent(targetPath)}`);
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({ error: 'Failed to browse' }));
        setError(data.error || `Error ${resp.status}`);
        return;
      }
      const data: BrowseResult = await resp.json();
      setBrowsePath(data.current);
      setParent(data.parent);
      setDirs(data.dirs);
    } catch {
      setError('Failed to connect');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      browse(value || '~');
    }
  }, [isOpen, browse, value]);

  const handleSelect = () => {
    onChange(browsePath);
    setIsOpen(false);
  };

  return (
    <div>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white text-sm"
          placeholder={placeholder || '~/projects/my-project'}
        />
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="px-3 py-2 rounded bg-gray-700 text-gray-300 text-sm hover:bg-gray-600 hover:text-white transition-colors border border-gray-600/50 whitespace-nowrap"
        >
          Browse
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" onClick={() => setIsOpen(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-lg max-h-[70vh] flex flex-col bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700/50">
              <h3 className="text-sm font-semibold text-white">Select Folder</h3>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 text-gray-400 hover:text-white hover:bg-gray-800 rounded"
              >
                ✕
              </button>
            </div>

            {/* Current path */}
            <div className="px-4 py-2 bg-gray-800/50 border-b border-gray-700/30">
              <div className="text-xs text-gray-400 font-mono truncate">{browsePath}</div>
            </div>

            {/* Directory listing */}
            <div className="flex-1 overflow-y-auto min-h-0">
              {loading && (
                <div className="p-4 text-center text-gray-500 text-sm">Loading...</div>
              )}
              {error && (
                <div className="p-4 text-center text-red-400 text-sm">{error}</div>
              )}
              {!loading && !error && (
                <div className="divide-y divide-gray-800/50">
                  {/* Up button */}
                  {parent !== browsePath && (
                    <button
                      type="button"
                      onClick={() => browse(parent)}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm text-gray-400 hover:bg-gray-800/60 hover:text-white transition-colors"
                    >
                      <span className="text-base">⬆</span>
                      <span>..</span>
                    </button>
                  )}
                  {dirs.length === 0 && !loading && (
                    <div className="p-4 text-center text-gray-600 text-sm">No subdirectories</div>
                  )}
                  {dirs.map((dir) => (
                    <button
                      key={dir.path}
                      type="button"
                      onClick={() => browse(dir.path)}
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm text-gray-300 hover:bg-gray-800/60 hover:text-white transition-colors"
                    >
                      <span className="text-base">📁</span>
                      <span className="truncate">{dir.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-700/50 bg-gray-800/30">
              <div className="text-xs text-gray-500 truncate max-w-[60%]">{browsePath}</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-3 py-1.5 rounded bg-gray-700 text-gray-300 text-sm hover:bg-gray-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSelect}
                  className="px-3 py-1.5 rounded bg-cyan-600 text-white text-sm hover:bg-cyan-500"
                >
                  Select This Folder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
