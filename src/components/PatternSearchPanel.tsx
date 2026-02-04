import { useState } from 'react';
import { memorySearch, type MemorySearchResult } from '../utils/apiClient';

export function PatternSearchPanel() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MemorySearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await memorySearch(query.trim(), 8);
      setResults(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Memory search failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-800 rounded-lg border border-gray-700 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">Pattern Search</h3>
        <span className="text-xs text-gray-400">ChromaDB memory</span>
      </div>
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search patterns..."
          className="flex-1 px-3 py-2 bg-gray-900 border border-gray-700 rounded text-sm text-white"
        />
        <button
          onClick={handleSearch}
          disabled={loading}
          className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-gray-600 text-white text-sm rounded"
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </div>
      {error && <div className="text-xs text-red-400">{error}</div>}
      {results.length === 0 ? (
        <p className="text-sm text-gray-400">Run a query to fetch pattern matches.</p>
      ) : (
        <div className="space-y-2 text-sm text-gray-200">
          {results.map((result, index) => (
            <div key={`${result.id ?? index}`} className="bg-gray-900 border border-gray-700 rounded p-3">
              <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                <span>{result.sessionKey || result.source || 'memory'}</span>
                {typeof result.score === 'number' && <span>{result.score.toFixed(2)}</span>}
              </div>
              <div className="text-sm text-gray-200 whitespace-pre-wrap">{result.content}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
