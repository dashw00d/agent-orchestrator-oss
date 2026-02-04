import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from '../ErrorBoundary';
import { OverviewErrorFallback, TasksErrorFallback } from '../SectionErrorFallbacks';

// Component that throws an error
function ThrowError({ message }: { message: string }) {
  throw new Error(message);
}

// Component that renders normally
function NormalComponent() {
  return <div>Normal content</div>;
}

describe('ErrorBoundary', () => {
  // Suppress console.error for these tests
  const originalError = console.error;
  beforeAll(() => {
    console.error = vi.fn();
  });
  afterAll(() => {
    console.error = originalError;
  });

  it('renders children when no error occurs', () => {
    render(
      <ErrorBoundary>
        <NormalComponent />
      </ErrorBoundary>
    );
    
    expect(screen.getByText('Normal content')).toBeInTheDocument();
  });

  it('renders default error fallback when error occurs', () => {
    render(
      <ErrorBoundary>
        <ThrowError message="Test error" />
      </ErrorBoundary>
    );
    
    expect(screen.getByText(/Something Went Wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/Test error/i)).toBeInTheDocument();
  });

  it('renders custom fallback when provided', () => {
    render(
      <ErrorBoundary fallback={OverviewErrorFallback} sectionName="Overview">
        <ThrowError message="Overview test error" />
      </ErrorBoundary>
    );
    
    expect(screen.getByText(/Overview Failed to Load/i)).toBeInTheDocument();
    expect(screen.getByText(/Overview test error/i)).toBeInTheDocument();
  });

  it('logs error with section context', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error');
    
    render(
      <ErrorBoundary sectionName="Tasks">
        <ThrowError message="Task error" />
      </ErrorBoundary>
    );
    
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('[ErrorBoundary: Tasks]'),
      expect.any(Error)
    );
  });

  it('provides recovery button in custom fallback', async () => {
    const user = userEvent.setup();
    let shouldThrow = true;

    function ConditionalThrow() {
      if (shouldThrow) {
        throw new Error('Conditional error');
      }
      return <div>Recovered content</div>;
    }

    const { rerender } = render(
      <ErrorBoundary fallback={TasksErrorFallback} sectionName="Tasks">
        <ConditionalThrow />
      </ErrorBoundary>
    );
    
    expect(screen.getByText(/Tasks Failed to Load/i)).toBeInTheDocument();
    
    // Reset the error
    shouldThrow = false;
    const tryAgainButton = screen.getByRole('button', { name: /Try Again/i });
    await user.click(tryAgainButton);
    
    // Force re-render to see if recovery works
    rerender(
      <ErrorBoundary fallback={TasksErrorFallback} sectionName="Tasks">
        <ConditionalThrow />
      </ErrorBoundary>
    );
  });

  it('renders section-specific error message for each section', () => {
    const sections = [
      { fallback: OverviewErrorFallback, name: 'Overview' },
      { fallback: TasksErrorFallback, name: 'Tasks' },
    ];

    sections.forEach(({ fallback, name }) => {
      const { unmount } = render(
        <ErrorBoundary fallback={fallback} sectionName={name}>
          <ThrowError message={`${name} error`} />
        </ErrorBoundary>
      );
      
      expect(screen.getByText(new RegExp(`${name} Failed to Load`, 'i'))).toBeInTheDocument();
      unmount();
    });
  });

  it('provides reload page button', () => {
    render(
      <ErrorBoundary fallback={TasksErrorFallback}>
        <ThrowError message="Test error" />
      </ErrorBoundary>
    );
    
    expect(screen.getByRole('button', { name: /Reload Page/i })).toBeInTheDocument();
  });
});
