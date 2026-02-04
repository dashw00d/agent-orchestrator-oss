/**
 * ImportPanel Component
 * 
 * Provides UI for importing/restoring dashboard state from JSON backups.
 * Features:
 * - Drag-and-drop or file picker upload
 * - JSON validation with detailed error reporting
 * - Preview of import contents before applying
 * - Warnings for data compatibility issues
 * - Confirmation step before state replacement
 */

import { useState, useRef, type DragEvent, type ChangeEvent } from 'react';
import { 
  importFromFile, 
  generateImportSummary,
  type ImportResult 
} from '../utils/importUtils';
import type { DashboardExport } from '../utils/export';
import { Markdown } from './Markdown';

interface ImportPanelProps {
  onImportSuccess: (data: DashboardExport) => void;
  onImportCancel?: () => void;
}

type ImportStep = 'upload' | 'preview' | 'confirm' | 'complete';

export function ImportPanel({ onImportSuccess, onImportCancel }: ImportPanelProps) {
  const [step, setStep] = useState<ImportStep>('upload');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Handles file selection (from input or drop)
   */
  const handleFileSelect = async (file: File) => {
    // Validate file type
    if (!file.name.endsWith('.json')) {
      setImportResult({
        success: false,
        errors: ['Please select a JSON file (.json)'],
        warnings: []
      });
      setStep('preview');
      return;
    }

    setIsProcessing(true);
    
    try {
      const result = await importFromFile(file);
      setImportResult(result);
      setStep('preview');
    } catch (err) {
      setImportResult({
        success: false,
        errors: ['Unexpected error: ' + (err instanceof Error ? err.message : String(err))],
        warnings: []
      });
      setStep('preview');
    } finally {
      setIsProcessing(false);
    }
  };

  /**
   * File input change handler
   */
  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  /**
   * Drag and drop handlers
   */
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  /**
   * Trigger file picker
   */
  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  /**
   * Apply import (replace dashboard state)
   */
  const handleApplyImport = () => {
    if (importResult?.success && importResult.data) {
      onImportSuccess(importResult.data);
      setStep('complete');
    }
  };

  /**
   * Reset to upload step
   */
  const handleReset = () => {
    setStep('upload');
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  /**
   * Cancel import
   */
  const handleCancel = () => {
    handleReset();
    onImportCancel?.();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Import Dashboard State</h2>
        <p className="text-gray-400">
          Restore dashboard from a previously exported JSON backup.
        </p>
      </div>

      {/* Upload Step */}
      {step === 'upload' && (
        <div className="space-y-4">
          {/* Drag and Drop Zone */}
          <div
            className={`
              border-2 border-dashed rounded-lg p-12 text-center transition-colors
              ${isDragging 
                ? 'border-cyan-400 bg-cyan-400/10' 
                : 'border-gray-600 hover:border-gray-500'
              }
            `}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="space-y-4">
              <div className="text-6xl">📁</div>
              <div>
                <p className="text-lg text-white mb-2">
                  {isDragging ? 'Drop file here' : 'Drag and drop JSON file here'}
                </p>
                <p className="text-sm text-gray-400 mb-4">
                  or
                </p>
                <button
                  onClick={handleBrowseClick}
                  className="px-6 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors"
                  disabled={isProcessing}
                >
                  {isProcessing ? 'Processing...' : 'Browse Files'}
                </button>
              </div>
            </div>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileInputChange}
            className="hidden"
          />

          {/* Info Box */}
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-400 mb-2">ℹ️ Import Notes</h3>
            <ul className="text-sm text-gray-300 space-y-1 list-disc list-inside">
              <li>Only import JSON files exported from this dashboard</li>
              <li>Import will <strong>replace</strong> current dashboard state</li>
              <li>You'll see a preview before confirming the import</li>
              <li>Export current state first if you want to keep it</li>
            </ul>
          </div>
        </div>
      )}

      {/* Preview Step */}
      {step === 'preview' && importResult && (
        <div className="space-y-4">
          {/* Validation Results */}
          {!importResult.success && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-red-400 mb-2">❌ Validation Errors</h3>
              <ul className="text-sm text-gray-300 space-y-1">
                {importResult.errors.map((error, i) => (
                  <li key={i} className="text-red-300">• {error}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Warnings (even on success) */}
          {importResult.warnings.length > 0 && (
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-yellow-400 mb-2">⚠️ Warnings</h3>
              <ul className="text-sm text-gray-300 space-y-1">
                {importResult.warnings.map((warning, i) => (
                  <li key={i} className="text-yellow-300">• {warning}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Success Preview */}
          {importResult.success && importResult.data && (
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-green-400 mb-3">✓ Valid Import File</h3>
              <div className="text-sm text-gray-300 prose prose-invert max-w-none">
                <Markdown content={generateImportSummary(importResult.data)} />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleReset}
              className="px-6 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
            >
              Try Another File
            </button>
            
            {importResult.success && (
              <button
                onClick={() => setStep('confirm')}
                className="px-6 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors"
              >
                Continue to Import
              </button>
            )}
          </div>
        </div>
      )}

      {/* Confirm Step */}
      {step === 'confirm' && importResult?.success && importResult.data && (
        <div className="space-y-4">
          {/* Warning Banner */}
          <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-orange-400 mb-2">⚠️ Confirm Import</h3>
            <p className="text-sm text-gray-300 mb-3">
              This will <strong>replace all current dashboard data</strong> with the imported state:
            </p>
            <ul className="text-sm text-gray-300 space-y-1 list-disc list-inside">
              <li>Current phase and role will change</li>
              <li>All tasks will be replaced</li>
              <li>Progress history will be replaced</li>
              <li>Blockers will be replaced</li>
              <li>Turn log will be replaced (if included)</li>
            </ul>
          </div>

          {/* Summary */}
          <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-white mb-3">Import Summary</h3>
            <div className="text-sm text-gray-300 prose prose-invert max-w-none">
              <Markdown content={generateImportSummary(importResult.data)} />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="px-6 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
            >
              Cancel
            </button>
            
            <button
              onClick={handleApplyImport}
              className="px-6 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-colors"
            >
              Confirm Import
            </button>
          </div>
        </div>
      )}

      {/* Complete Step */}
      {step === 'complete' && (
        <div className="space-y-4">
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-6 text-center">
            <div className="text-6xl mb-4">✓</div>
            <h3 className="text-xl font-semibold text-green-400 mb-2">Import Complete</h3>
            <p className="text-gray-300">
              Dashboard state has been successfully restored from backup.
            </p>
          </div>

          <div className="text-center">
            <button
              onClick={handleReset}
              className="px-6 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors"
            >
              Import Another File
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
