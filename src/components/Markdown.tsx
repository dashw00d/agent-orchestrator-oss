import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Components } from 'react-markdown';

/**
 * Props for the Markdown component
 */
interface MarkdownProps {
  /** Markdown-formatted text to render */
  content: string;
  /** Optional Tailwind classes for wrapper div */
  className?: string;
}

/**
 * Markdown Component
 * 
 * Renders markdown content with GitHub Flavored Markdown support.
 * Applies custom styling to all markdown elements for dashboard consistency.
 * 
 * Supported markdown features:
 * - Headings (h1-h3) with hierarchy styling
 * - Paragraphs with proper spacing
 * - Ordered and unordered lists
 * - Inline and block code with syntax highlighting
 * - Bold and italic text
 * - Links (cyan color, external opens in new tab)
 * - Blockquotes with gray styling
 * - Horizontal rules
 * - GitHub Flavored Markdown (tables, strikethrough, task lists)
 * 
 * Styling notes:
 * - Dark theme optimized (gray backgrounds, white/cyan accents)
 * - Inline code: cyan with gray background
 * - Block code: full-width with overflow handling
 * - Links open in new tab with noopener/noreferrer security
 * 
 * @param content - Markdown string to parse and render
 * @param className - Optional CSS classes for wrapper customization
 * @returns Rendered HTML from markdown with custom component styling
 * 
 * @example
 * ```tsx
 * <Markdown content="# Hello\n\nThis is **bold** text." />
 * <Markdown content={task.description} className="mt-4" />
 * ```
 */
export function Markdown({ content, className = '' }: MarkdownProps) {
  const components: Components = {
    // Headings
    h1: ({ children }) => <h1 className="text-xl font-bold mb-2 text-white">{children}</h1>,
    h2: ({ children }) => <h2 className="text-lg font-semibold mb-2 text-gray-200">{children}</h2>,
    h3: ({ children }) => <h3 className="text-base font-semibold mb-1 text-gray-300">{children}</h3>,
    
    // Paragraphs
    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
    
    // Lists
    ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
    ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
    li: ({ children }) => <li className="text-gray-300">{children}</li>,
    
    // Code
    code: ({ children, className }) => {
      const isInline = !className?.includes('language-');
      return isInline ? (
        <code className="bg-gray-800 text-cyan-400 px-1 py-0.5 rounded text-sm font-mono">
          {children}
        </code>
      ) : (
        <code className="block bg-gray-800 text-gray-300 p-2 rounded text-sm font-mono overflow-x-auto mb-2">
          {children}
        </code>
      );
    },
    
    // Emphasis
    strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
    em: ({ children }) => <em className="italic text-gray-300">{children}</em>,
    
    // Links
    a: ({ children, href }) => (
      <a 
        href={href} 
        target="_blank" 
        rel="noopener noreferrer"
        className="text-cyan-400 hover:text-cyan-300 underline"
      >
        {children}
      </a>
    ),
    
    // Blockquotes
    blockquote: ({ children }) => (
      <blockquote className="border-l-4 border-gray-600 pl-4 italic text-gray-400 mb-2">
        {children}
      </blockquote>
    ),
    
    // Horizontal rule
    hr: () => <hr className="border-gray-700 my-4" />,
  };

  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
