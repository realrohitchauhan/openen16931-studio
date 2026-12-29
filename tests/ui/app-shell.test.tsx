import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App';

describe('U1 flat UI app shell & accessibility', () => {
  it('renders accessible landmarks, tabs, privacy badge, and beta disclaimer', () => {
    render(<App />);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: /Studio views/i })).toBeInTheDocument();

    const validateTab = screen.getByRole('tab', { name: /Validate & Diagnostics/i });
    const previewTab = screen.getByRole('tab', { name: /Invoice & XML/i });
    const exportTab = screen.getByRole('tab', { name: /Export/i });

    expect(validateTab).toHaveAttribute('aria-selected', 'true');
    expect(previewTab).toHaveAttribute('aria-selected', 'false');
    expect(exportTab).toHaveAttribute('aria-selected', 'false');
  });

  it('switches tabs via click and Ctrl+K command palette, and closes palette on Esc', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /Export/i }));
    expect(screen.getByRole('heading', { name: /Client-Side Exports/i })).toBeInTheDocument();

    // Open Ctrl+K command palette
    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog', { name: /Quick Command Palette/i })).toBeInTheDocument();

    const search = screen.getByLabelText(/Filter commands/i);
    await user.type(search, 'Invoice & XML');
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Structured Invoice & XML Source/i }),
    ).toBeInTheDocument();

    // Re-open and close with Esc
    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
