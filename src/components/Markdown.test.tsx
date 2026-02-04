import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Markdown } from './Markdown';

describe('Markdown', () => {
  describe('Headings', () => {
    it('renders h1 with correct styling', () => {
      render(<Markdown content="# Heading 1" />);
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toBeInTheDocument();
      expect(heading).toHaveTextContent('Heading 1');
      expect(heading).toHaveClass('text-xl', 'font-bold', 'mb-2', 'text-white');
    });

    it('renders h2 with correct styling', () => {
      render(<Markdown content="## Heading 2" />);
      const heading = screen.getByRole('heading', { level: 2 });
      expect(heading).toBeInTheDocument();
      expect(heading).toHaveTextContent('Heading 2');
      expect(heading).toHaveClass('text-lg', 'font-semibold', 'mb-2', 'text-gray-200');
    });

    it('renders h3 with correct styling', () => {
      render(<Markdown content="### Heading 3" />);
      const heading = screen.getByRole('heading', { level: 3 });
      expect(heading).toBeInTheDocument();
      expect(heading).toHaveTextContent('Heading 3');
      expect(heading).toHaveClass('text-base', 'font-semibold', 'mb-1', 'text-gray-300');
    });

    it('renders multiple headings', () => {
      const content = '# Main Title\n## Subtitle\n### Section';
      render(<Markdown content={content} />);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Main Title');
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Subtitle');
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Section');
    });
  });

  describe('Paragraphs', () => {
    it('renders paragraph text', () => {
      render(<Markdown content="This is a paragraph." />);
      expect(screen.getByText('This is a paragraph.')).toBeInTheDocument();
    });

    it('renders multiple paragraphs', () => {
      const content = 'First paragraph.\n\nSecond paragraph.';
      render(<Markdown content={content} />);
      expect(screen.getByText('First paragraph.')).toBeInTheDocument();
      expect(screen.getByText('Second paragraph.')).toBeInTheDocument();
    });

    it('applies mb-2 class to paragraphs', () => {
      const { container } = render(<Markdown content="Test paragraph." />);
      const paragraph = container.querySelector('p');
      expect(paragraph).toHaveClass('mb-2', 'last:mb-0');
    });
  });

  describe('Emphasis', () => {
    it('renders bold text with strong tag', () => {
      render(<Markdown content="This is **bold** text." />);
      const strong = screen.getByText('bold');
      expect(strong.tagName).toBe('STRONG');
      expect(strong).toHaveClass('font-semibold', 'text-white');
    });

    it('renders italic text with em tag', () => {
      render(<Markdown content="This is *italic* text." />);
      const em = screen.getByText('italic');
      expect(em.tagName).toBe('EM');
      expect(em).toHaveClass('italic', 'text-gray-300');
    });

    it('renders combined bold and italic', () => {
      render(<Markdown content="This is ***bold and italic*** text." />);
      // Both strong and em should exist in the DOM
      const { container } = render(<Markdown content="This is ***bold and italic*** text." />);
      expect(container.querySelector('strong')).toBeInTheDocument();
      expect(container.querySelector('em')).toBeInTheDocument();
    });
  });

  describe('Lists', () => {
    it('renders unordered list', () => {
      const content = '- Item 1\n- Item 2\n- Item 3';
      render(<Markdown content={content} />);
      const list = screen.getByRole('list');
      expect(list.tagName).toBe('UL');
      expect(list).toHaveClass('list-disc', 'list-inside', 'mb-2', 'space-y-1');
    });

    it('renders ordered list', () => {
      const content = '1. First\n2. Second\n3. Third';
      render(<Markdown content={content} />);
      const list = screen.getByRole('list');
      expect(list.tagName).toBe('OL');
      expect(list).toHaveClass('list-decimal', 'list-inside', 'mb-2', 'space-y-1');
    });

    it('renders list items with correct styling', () => {
      const content = '- Item 1\n- Item 2';
      const { container } = render(<Markdown content={content} />);
      const items = container.querySelectorAll('li');
      expect(items).toHaveLength(2);
      items.forEach(item => {
        expect(item).toHaveClass('text-gray-300');
      });
    });

    it('renders nested lists', () => {
      const content = '- Parent 1\n  - Child 1\n  - Child 2\n- Parent 2';
      const { container } = render(<Markdown content={content} />);
      const lists = container.querySelectorAll('ul');
      expect(lists.length).toBeGreaterThan(1); // Parent + nested list
    });
  });

  describe('Code', () => {
    it('renders inline code with correct styling', () => {
      render(<Markdown content="Use `npm install` to install." />);
      const code = screen.getByText('npm install');
      expect(code.tagName).toBe('CODE');
      expect(code).toHaveClass('bg-gray-800', 'text-cyan-400', 'px-1', 'py-0.5', 'rounded', 'text-sm', 'font-mono');
    });

    it('renders block code with correct styling', () => {
      const content = '```javascript\nconst x = 42;\n```';
      const { container } = render(<Markdown content={content} />);
      const code = container.querySelector('code.block');
      expect(code).toHaveClass('block', 'bg-gray-800', 'text-gray-300', 'p-2', 'rounded', 'text-sm', 'font-mono', 'overflow-x-auto', 'mb-2');
    });

    it('distinguishes inline from block code by className', () => {
      const content = 'Inline `code` and:\n```javascript\nblock code\n```';
      const { container } = render(<Markdown content={content} />);
      const inlineCode = screen.getByText('code');
      const blockCode = container.querySelector('code.block');
      
      expect(inlineCode).toHaveClass('text-cyan-400'); // Inline style
      expect(blockCode).toHaveClass('block'); // Block style
    });

    it('preserves code content exactly', () => {
      const content = '```\n<html>\n  <body>Test</body>\n</html>\n```';
      render(<Markdown content={content} />);
      expect(screen.getByText(/<html>/)).toBeInTheDocument();
    });
  });

  describe('Links', () => {
    it('renders links with correct href', () => {
      render(<Markdown content="Visit [OpenClaw](https://openclaw.ai)" />);
      const link = screen.getByRole('link', { name: 'OpenClaw' });
      expect(link).toHaveAttribute('href', 'https://openclaw.ai');
    });

    it('opens links in new tab', () => {
      render(<Markdown content="[External](https://example.com)" />);
      const link = screen.getByRole('link');
      expect(link).toHaveAttribute('target', '_blank');
    });

    it('adds security attributes to links', () => {
      render(<Markdown content="[Link](https://example.com)" />);
      const link = screen.getByRole('link');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it('applies cyan color classes to links', () => {
      render(<Markdown content="[Link](https://example.com)" />);
      const link = screen.getByRole('link');
      expect(link).toHaveClass('text-cyan-400', 'hover:text-cyan-300', 'underline');
    });

    it('renders multiple links', () => {
      const content = '[First](https://first.com) and [Second](https://second.com)';
      render(<Markdown content={content} />);
      const links = screen.getAllByRole('link');
      expect(links).toHaveLength(2);
      expect(links[0]).toHaveTextContent('First');
      expect(links[1]).toHaveTextContent('Second');
    });
  });

  describe('Blockquotes', () => {
    it('renders blockquote with correct styling', () => {
      const content = '> This is a quote';
      const { container } = render(<Markdown content={content} />);
      const blockquote = container.querySelector('blockquote');
      expect(blockquote).toBeInTheDocument();
      expect(blockquote).toHaveClass('border-l-4', 'border-gray-600', 'pl-4', 'italic', 'text-gray-400', 'mb-2');
    });

    it('renders multi-line blockquote', () => {
      const content = '> Line 1\n> Line 2\n> Line 3';
      const { container } = render(<Markdown content={content} />);
      const blockquote = container.querySelector('blockquote');
      expect(blockquote).toBeInTheDocument();
      expect(blockquote?.textContent).toContain('Line 1');
      expect(blockquote?.textContent).toContain('Line 2');
    });
  });

  describe('Horizontal Rules', () => {
    it('renders horizontal rule', () => {
      const content = 'Before\n\n---\n\nAfter';
      const { container } = render(<Markdown content={content} />);
      const hr = container.querySelector('hr');
      expect(hr).toBeInTheDocument();
      expect(hr).toHaveClass('border-gray-700', 'my-4');
    });
  });

  describe('GitHub Flavored Markdown', () => {
    it('renders strikethrough text', () => {
      const content = 'This is ~~crossed out~~.';
      const { container } = render(<Markdown content={content} />);
      const del = container.querySelector('del');
      expect(del).toBeInTheDocument();
      expect(del).toHaveTextContent('crossed out');
    });

    it('renders tables', () => {
      const content = '| Col 1 | Col 2 |\n|-------|-------|\n| A     | B     |';
      const { container } = render(<Markdown content={content} />);
      const table = container.querySelector('table');
      expect(table).toBeInTheDocument();
    });

    it('renders task lists', () => {
      const content = '- [x] Completed task\n- [ ] Incomplete task';
      const { container } = render(<Markdown content={content} />);
      const checkboxes = container.querySelectorAll('input[type="checkbox"]');
      expect(checkboxes).toHaveLength(2);
      expect(checkboxes[0]).toBeChecked();
      expect(checkboxes[1]).not.toBeChecked();
    });
  });

  describe('Custom className', () => {
    it('applies custom className to wrapper div', () => {
      const { container } = render(<Markdown content="Test" className="custom-class mt-4" />);
      const wrapper = container.firstChild;
      expect(wrapper).toHaveClass('custom-class', 'mt-4');
    });

    it('works without custom className', () => {
      const { container } = render(<Markdown content="Test" />);
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper.className).toBe('');
    });
  });

  describe('Edge Cases', () => {
    it('renders empty string', () => {
      const { container } = render(<Markdown content="" />);
      expect(container.firstChild).toBeInTheDocument();
    });

    it('renders whitespace-only content', () => {
      const { container } = render(<Markdown content="   \n\n   " />);
      expect(container.firstChild).toBeInTheDocument();
    });

    it('handles special HTML characters', () => {
      const content = 'Use < and > symbols.';
      render(<Markdown content={content} />);
      expect(screen.getByText(/Use < and > symbols/)).toBeInTheDocument();
    });

    it('handles markdown with mixed syntax', () => {
      const content = '# Title\n\nParagraph with **bold** and *italic* and `code`.\n\n- List item\n\n> Quote';
      render(<Markdown content={content} />);
      expect(screen.getByRole('heading')).toHaveTextContent('Title');
      expect(screen.getByText('bold')).toBeInTheDocument();
      expect(screen.getByText('italic')).toBeInTheDocument();
      expect(screen.getByText('code')).toBeInTheDocument();
      expect(screen.getByRole('list')).toBeInTheDocument();
    });

    it('preserves line breaks in code blocks', () => {
      const content = '```\nLine 1\nLine 2\nLine 3\n```';
      const { container } = render(<Markdown content={content} />);
      const code = container.querySelector('code');
      expect(code?.textContent).toContain('Line 1');
      expect(code?.textContent).toContain('Line 2');
      expect(code?.textContent).toContain('Line 3');
    });
  });

  describe('Complex Content', () => {
    it('renders task description with all features', () => {
      const content = `# Task Title

This is a **description** with *emphasis* and \`code\`.

- Feature 1
- Feature 2

\`\`\`javascript
const example = true;
\`\`\`

Visit [docs](https://example.com) for more.`;

      render(<Markdown content={content} />);
      
      expect(screen.getByRole('heading')).toHaveTextContent('Task Title');
      expect(screen.getByText('description')).toBeInTheDocument();
      expect(screen.getByText('emphasis')).toBeInTheDocument();
      expect(screen.getByText('code')).toBeInTheDocument();
      expect(screen.getByRole('list')).toBeInTheDocument();
      expect(screen.getByRole('link')).toHaveAttribute('href', 'https://example.com');
    });

    it('renders nested markdown structures', () => {
      const content = `# Main Heading

## Subsection

- Parent item
  - Nested item 1
  - Nested item 2
- Another parent

> Quote with **bold** text

1. First
2. Second
3. Third`;

      const { container } = render(<Markdown content={content} />);
      
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
      expect(container.querySelectorAll('ul')).toHaveLength(2); // Parent + nested
      expect(container.querySelector('ol')).toBeInTheDocument();
      expect(container.querySelector('blockquote')).toBeInTheDocument();
    });
  });
});
