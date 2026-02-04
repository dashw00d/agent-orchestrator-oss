import { useCallback, useEffect, useMemo, useState } from 'react';
import { getWorkspaceRootPath, listWorkspaceEntries, workspaceRead, workspaceWrite } from '../utils/apiClient';
import type { WorkspaceEntry } from '../types/workspace';

function getParentPath(pathValue: string): string {
  const trimmed = pathValue.replace(/\/+$/, '');
  const index = trimmed.lastIndexOf('/');
  if (index <= 0) return '/';
  return trimmed.slice(0, index);
}

export function WorkspaceBrowser() {
  const rootPath = getWorkspaceRootPath() || '/';
  const [currentPath, setCurrentPath] = useState(rootPath);
  const [entries, setEntries] = useState<WorkspaceEntry[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      if (a.isDirectory && !b.isDirectory) return -1;
      if (!a.isDirectory && b.isDirectory) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [entries]);

  const loadEntries = useCallback(async (pathValue: string) => {
    const list = await listWorkspaceEntries(pathValue);
    setEntries(list);
  }, []);

  useEffect(() => {
    loadEntries(currentPath);
  }, [currentPath, loadEntries]);

  const openFile = async (entry: WorkspaceEntry) => {
    const content = await workspaceRead(entry.path);
    setSelectedFile(entry.path);
    setFileContent(content ?? '');
    setIsDirty(false);
    setStatus(null);
  };

  const handleEntryClick = (entry: WorkspaceEntry) => {
    if (entry.isDirectory) {
      setCurrentPath(entry.path);
      setSelectedFile(null);
      setFileContent('');
      setIsDirty(false);
      return;
    }
    openFile(entry);
  };

  const handleSave = async () => {
    if (!selectedFile) return;
    const ok = await workspaceWrite(selectedFile, fileContent);
    setStatus(ok ? 'Saved.' : 'Save failed.');
    if (ok) setIsDirty(false);
  };

  const canGoUp = currentPath !== rootPath;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="md:col-span-1 bg-gray-900/60 border border-gray-700 rounded-lg p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-white">Workspace</div>
          <button
            onClick={() => canGoUp && setCurrentPath(getParentPath(currentPath))}
            disabled={!canGoUp}
            className="px-2 py-1 text-xs rounded bg-gray-700 text-gray-200 disabled:opacity-50"
          >
            Up
          </button>
        </div>
        <div className="text-xs text-gray-500 break-all">{currentPath}</div>
        <div className="space-y-1 max-h-[360px] overflow-y-auto pr-1">
          {sortedEntries.length === 0 && (
            <div className="text-xs text-gray-500">No entries.</div>
          )}
          {sortedEntries.map((entry) => (
            <button
              key={entry.path}
              onClick={() => handleEntryClick(entry)}
              className={`w-full text-left px-2 py-1 rounded text-xs ${
                entry.path === selectedFile
                  ? 'bg-cyan-700/60 text-white'
                  : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              {entry.isDirectory ? '📁' : '📄'} {entry.name}
            </button>
          ))}
        </div>
      </div>

      <div className="md:col-span-2 bg-gray-900/60 border border-gray-700 rounded-lg p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-white">File Editor</div>
            <div className="text-xs text-gray-500">{selectedFile || 'Select a file to view/edit'}</div>
          </div>
          <button
            onClick={handleSave}
            disabled={!selectedFile || !isDirty}
            className="px-3 py-1.5 rounded bg-cyan-600 text-white text-xs hover:bg-cyan-500 disabled:opacity-50"
          >
            Save
          </button>
        </div>
        <textarea
          value={fileContent}
          onChange={(event) => {
            setFileContent(event.target.value);
            setIsDirty(true);
            setStatus(null);
          }}
          className="w-full min-h-[320px] bg-gray-800 border border-gray-700 rounded p-2 text-xs text-gray-100 font-mono"
          placeholder="Select a file to view/edit"
          disabled={!selectedFile}
        />
        {status && <div className="text-xs text-gray-400">{status}</div>}
      </div>
    </div>
  );
}
