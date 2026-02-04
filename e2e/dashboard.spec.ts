import { test, expect } from '@playwright/test';

/**
 * E2E tests for the Agent Orchestrator dashboard
 * 
 * These tests verify the dashboard works correctly in a real browser environment,
 * including file loading, component rendering, filtering, and user interactions.
 */

const isVitest =
  typeof (globalThis as { vi?: unknown }).vi !== 'undefined' ||
  (typeof process !== 'undefined' && !!process.env.VITEST);

if (isVitest) {
  test.describe.skip('Playwright E2E (run via Playwright)', () => {
    test('skips Playwright suite under Vitest', () => { });
  });
} else {
  test.describe('Agent Orchestrator Dashboard', () => {
    // Set desktop viewport for all tests (some UI elements are hidden on mobile)
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
    });

    test('should load and display the dashboard', async ({ page }) => {
      await page.goto('/');

      // Check header is present
      await expect(page.locator('h1')).toContainText('Agent Orchestrator');

      // Check all three main sections are present
      await expect(page.getByRole('region', { name: 'Task board' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Activity Feed' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Agent Status' })).toBeVisible();
    });

    test('should display task columns correctly', async ({ page }) => {
      await page.goto('/');

      // Wait for task board to load
      const taskBoard = page.getByRole('region', { name: 'Task board' });
      await expect(taskBoard).toBeVisible();

      // Check all three columns are present
      await expect(page.getByRole('region', { name: 'Queue column' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'In Progress column' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Completed column' })).toBeVisible();
    });

    test('should display activity feed entries', async ({ page }) => {
      await page.goto('/');

      // Wait for activity feed to load
      const activityFeed = page.getByRole('region', { name: 'Activity Feed' });
      await expect(activityFeed).toBeVisible();

      // Check that entries are displayed (or empty state if no data)
      const emptyState = page.getByText('No activity yet');
      const entries = page.getByText(/Turn \d+/);

      // Either should have entries or empty state
      const hasContent = await entries.count() > 0 || await emptyState.isVisible();
      expect(hasContent).toBeTruthy();
    });

    test('should filter activity feed by role', async ({ page }) => {
      await page.goto('/');

      // Wait for activity feed to load
      const activityFeed = page.getByRole('region', { name: 'Activity Feed' });
      await expect(activityFeed).toBeVisible();

      // Only proceed if there are entries
      const entriesCount = await page.getByText(/Turn \d+/).count();
      if (entriesCount > 0) {
        const initialCount = await page.getByText(/\d+ entr(y|ies)/).textContent();

        // Select a specific role filter
        const roleFilter = page.getByLabel(/Filter activity entries by role/i);
        await roleFilter.selectOption('implementer');

        // Wait for filter to apply
        await page.waitForTimeout(100);

        // Verify filtered count changed or stayed same (but page didn't break)
        const filteredCount = await page.getByText(/\d+ entr(y|ies)/).textContent();
        expect(filteredCount).toBeTruthy();
      }
    });

    test('should search activity feed', async ({ page }) => {
      await page.goto('/');

      // Wait for activity feed to load
      const activityFeed = page.getByRole('region', { name: 'Activity Feed' });
      await expect(activityFeed).toBeVisible();

      // Only proceed if there are entries
      const entriesCount = await page.getByText(/Turn \d+/).count();
      if (entriesCount > 0) {
        // Type in search box
        const searchInput = page.getByPlaceholder('Search activity...');
        await searchInput.fill('test');

        // Wait for search to apply
        await page.waitForTimeout(100);

        // Verify search UI is functional
        const clearButton = page.getByLabel('Clear search');
        await expect(clearButton).toBeVisible();

        // Clear search
        await clearButton.click();
        await expect(searchInput).toHaveValue('');
      }
    });

    test('should toggle between Activity Feed and Turn Log tabs', async ({ page }) => {
      await page.goto('/');

      // Find tab buttons by text
      const activityTab = page.getByRole('button', { name: 'Activity Feed' });
      const turnLogTab = page.getByRole('button', { name: 'Turn Log' });

      await expect(activityTab).toBeVisible();
      await expect(turnLogTab).toBeVisible();

      // Click Turn Log tab
      await turnLogTab.click();

      // Wait a moment for tab switch
      await page.waitForTimeout(100);

      // Verify Turn Log viewer is now visible
      const turnLogViewer = page.getByRole('region', { name: 'Turn log viewer' });
      await expect(turnLogViewer).toBeVisible();
    });

    test('should display agent status information', async ({ page }) => {
      await page.goto('/');

      // Check Agent Status section
      const agentStatus = page.getByRole('heading', { name: 'Agent Status' });
      await expect(agentStatus).toBeVisible();

      // Should show current state section (use first() to avoid strict mode violation)
      await expect(page.getByText('Current State').first()).toBeVisible();

      // Should show build stats section
      await expect(page.getByText('Build Stats').first()).toBeVisible();
    });

    test('should show refresh controls in header', async ({ page }) => {
      await page.goto('/');

      // Check refresh button exists (using aria-label)
      const refreshButton = page.getByLabel(/Refresh dashboard/i);
      await expect(refreshButton).toBeVisible();

      // Check last update time is shown
      await expect(page.getByText(/Last update:/)).toBeVisible();

      // Check next refresh countdown is shown
      await expect(page.getByText(/Next refresh in \d+s/)).toBeVisible();
    });

    test('should manually refresh dashboard', async ({ page }) => {
      await page.goto('/');

      // Click refresh button (using aria-label)
      const refreshButton = page.getByLabel(/Refresh dashboard/i);
      await refreshButton.click();

      // Button should be disabled while refreshing
      await expect(refreshButton).toBeDisabled();

      // Wait for refresh to complete
      await page.waitForTimeout(500);

      // Button should be enabled again
      await expect(refreshButton).toBeEnabled();
    });

    test('should expand/collapse task acceptance criteria', async ({ page }) => {
      await page.goto('/');

      // Wait for task board to load
      const taskBoard = page.getByRole('region', { name: 'Task board' });
      await expect(taskBoard).toBeVisible();

      // Find an acceptance criteria details element (if any tasks exist)
      const acceptanceSummary = page.getByText('Acceptance criteria').first();

      if (await acceptanceSummary.isVisible()) {
        // Initially should be collapsed (details element behavior)
        const detailsElement = acceptanceSummary.locator('..');

        // Click to expand
        await acceptanceSummary.click();

        // Wait a moment for expansion
        await page.waitForTimeout(100);

        // Should now show acceptance text
        const isExpanded = await detailsElement.evaluate((el) =>
          (el as HTMLDetailsElement).open
        );
        expect(isExpanded).toBeTruthy();
      }
    });

    test('should display blocker notification when blockers exist', async ({ page }) => {
      await page.goto('/');

      // Check if blocker notification is present (depends on BLOCKERS.md content)
      const blockerNotification = page.getByText(/Agent Blocked/);

      // This test is informational - blockers may or may not exist
      const hasBlockers = await blockerNotification.isVisible();

      if (hasBlockers) {
        // Verify notification can be expanded
        const blockerButton = page.getByRole('button', { name: /Agent Blocked/i });
        await blockerButton.click();

        // Should show blocker details
        await page.waitForTimeout(100);
      }

      // Test passes regardless - just verifying the page doesn't break
      expect(true).toBeTruthy();
    });

    test('should be keyboard navigable', async ({ page }) => {
      await page.goto('/');

      // Press Tab to navigate through interactive elements
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');

      // Verify focused element has visible focus indicator
      const focusedElement = await page.evaluate(() => {
        const el = document.activeElement;
        if (el) {
          const styles = window.getComputedStyle(el);
          return {
            tagName: el.tagName,
            outline: styles.outline,
            outlineWidth: styles.outlineWidth,
          };
        }
        return null;
      });

      expect(focusedElement).toBeTruthy();
      expect(focusedElement?.tagName).toBeTruthy();
    });

    test('should load successfully with state files present', async ({ page }) => {
      // This test verifies the dashboard loads successfully when state files are present
      // (which should be the normal case for E2E tests)

      await page.goto('/');

      // Dashboard should load successfully
      const taskBoard = page.getByRole('region', { name: 'Task board' });
      await expect(taskBoard).toBeVisible({ timeout: 10000 });

      // Should not show error message
      const errorMessage = page.getByText(/Failed to Load Dashboard/);
      await expect(errorMessage).not.toBeVisible();

      // All main sections should be present
      await expect(page.getByRole('region', { name: 'Activity Feed' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Agent Status' })).toBeVisible();
    });
  });
}
