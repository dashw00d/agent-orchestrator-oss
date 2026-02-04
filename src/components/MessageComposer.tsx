import { memo, useState, useEffect, useRef } from 'react';
import type { SessionInfo } from '../utils/apiClient';
import { sendToSession } from '../utils/apiClient';

interface MessageTemplate {
    id: string;
    name: string;
    content: string;
}

const TEMPLATE_STORAGE_KEY = 'agent-orchestrator-message-templates';

interface MessageComposerProps {
    isOpen: boolean;
    onClose: () => void;
    sessions: SessionInfo[];
    targetSession?: string; // Pre-selected session
    onMessageSent?: (sessionKey: string, message: string) => void;
}

/**
 * Modal for composing and sending messages to agent sessions
 */
export const MessageComposer = memo<MessageComposerProps>(({
    isOpen,
    onClose,
    sessions,
    targetSession,
    onMessageSent,
}) => {
    const [selectedSession, setSelectedSession] = useState(targetSession || '');
    const [message, setMessage] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [templates, setTemplates] = useState<MessageTemplate[]>(() => loadTemplates());
    const [templateName, setTemplateName] = useState('');
    const [selectedTemplateId, setSelectedTemplateId] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Update selected session when targetSession prop changes
    useEffect(() => {
        if (targetSession) {
            setSelectedSession(targetSession);
        }
    }, [targetSession]);

    // Focus textarea when modal opens
    useEffect(() => {
        if (isOpen && textareaRef.current) {
            // Small delay to let animation complete
            setTimeout(() => textareaRef.current?.focus(), 100);
        }
    }, [isOpen]);

    // Reset state when modal closes
    useEffect(() => {
        if (!isOpen) {
            setMessage('');
            setError(null);
            setIsSending(false);
            setTemplateName('');
            setSelectedTemplateId('');
        }
    }, [isOpen]);

    useEffect(() => {
        saveTemplates(templates);
    }, [templates]);

    const handleSend = async () => {
        if (!selectedSession || !message.trim()) return;

        setIsSending(true);
        setError(null);

        const result = await sendToSession(selectedSession, message.trim());

        if (result.ok) {
            onMessageSent?.(selectedSession, message.trim());
            setMessage('');
            onClose();
        } else {
            setError(result.error || 'Failed to send message');
        }

        setIsSending(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        // Cmd/Ctrl + Enter to send
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSend();
        }
        // Escape to close
        if (e.key === 'Escape') {
            onClose();
        }
    };

    const handleTemplateSelect = (templateId: string) => {
        setSelectedTemplateId(templateId);
        const template = templates.find(t => t.id === templateId);
        if (template) {
            setMessage(template.content);
        }
    };

    const handleTemplateSave = () => {
        const trimmedName = templateName.trim();
        const trimmedMessage = message.trim();
        if (!trimmedName || !trimmedMessage) {
            setError('Template name and message content are required');
            return;
        }

        const newTemplate: MessageTemplate = {
            id: `${Date.now()}`,
            name: trimmedName,
            content: trimmedMessage,
        };
        setTemplates(prev => [newTemplate, ...prev]);
        setTemplateName('');
        setError(null);
    };

    const handleTemplateDelete = () => {
        if (!selectedTemplateId) return;
        setTemplates(prev => prev.filter(t => t.id !== selectedTemplateId));
        setSelectedTemplateId('');
    };

    if (!isOpen) return null;

    // Parse session key for display
    const getSessionLabel = (sessionKey: string) => {
        const parts = sessionKey.split(':');
        if (parts.length >= 2) {
            const agent = parts[1];
            const type = parts.slice(2).join(':') || 'main';
            return `${agent} (${type})`;
        }
        return sessionKey;
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={onClose}
        >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

            {/* Modal */}
            <div
                className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-gray-800 rounded-xl border border-gray-700 shadow-2xl"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-700">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        Send Message
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="p-4 space-y-4">
                    {/* Session selector */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1.5">
                            Target Session
                        </label>
                        <select
                            value={selectedSession}
                            onChange={(e) => setSelectedSession(e.target.value)}
                            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                        >
                            <option value="">Select a session...</option>
                            {sessions.map((session) => (
                                <option key={session.sessionKey} value={session.sessionKey}>
                                    {getSessionLabel(session.sessionKey)}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Message input */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-1.5">
                            Message
                        </label>
                        <textarea
                            ref={textareaRef}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Type your message..."
                            rows={4}
                            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent resize-none"
                        />
                        <p className="mt-1 text-xs text-gray-500">
                            Press <kbd className="px-1 py-0.5 bg-gray-700 rounded text-gray-400">⌘</kbd>+<kbd className="px-1 py-0.5 bg-gray-700 rounded text-gray-400">Enter</kbd> to send
                        </p>
                    </div>

                    {/* Templates */}
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-gray-300">
                            Message Templates
                        </label>
                        <div className="flex gap-2">
                            <select
                                value={selectedTemplateId}
                                onChange={(e) => handleTemplateSelect(e.target.value)}
                                className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-sm"
                            >
                                <option value="">Select template...</option>
                                {templates.map((template) => (
                                    <option key={template.id} value={template.id}>
                                        {template.name}
                                    </option>
                                ))}
                            </select>
                            <button
                                onClick={handleTemplateDelete}
                                disabled={!selectedTemplateId}
                                className="px-3 py-2 bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-500 text-xs text-white rounded-lg transition-colors"
                            >
                                Delete
                            </button>
                        </div>
                        <div className="flex gap-2">
                            <input
                                value={templateName}
                                onChange={(e) => setTemplateName(e.target.value)}
                                placeholder="Template name"
                                className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-sm"
                            />
                            <button
                                onClick={handleTemplateSave}
                                className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-xs text-white rounded-lg transition-colors"
                            >
                                Save
                            </button>
                        </div>
                    </div>

                    {/* Error display */}
                    {error && (
                        <div className="p-3 bg-red-900/30 border border-red-700 rounded-lg text-red-300 text-sm">
                            {error}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-700">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSend}
                        disabled={!selectedSession || !message.trim() || isSending}
                        className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center gap-2"
                    >
                        {isSending ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                Sending...
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                </svg>
                                Send
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
});

MessageComposer.displayName = 'MessageComposer';

function loadTemplates(): MessageTemplate[] {
    try {
        const stored = localStorage.getItem(TEMPLATE_STORAGE_KEY);
        if (stored) {
            return JSON.parse(stored) as MessageTemplate[];
        }
    } catch {
        // ignore
    }
    return [];
}

function saveTemplates(templates: MessageTemplate[]) {
    try {
        localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
    } catch {
        // ignore
    }
}
