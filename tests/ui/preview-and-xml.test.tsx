import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App';

describe('U3 structured invoice preview & XML source viewer', () => {
  it('renders structured invoice preview (seller, buyer, lines, VAT, totals) and jumps/highlights XML line on diagnostic click', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Load broken sample to get actionable line-tagged diagnostics
    await user.click(screen.getByRole('button', { name: /Broken VAT\/Fields/i }));
    await waitFor(() => {
      expect(screen.getByText('BR-S-09')).toBeInTheDocument();
    });

    // Click the Line button inside the diagnostics panel to jump to Invoice & XML
    const jumpButtons = screen.getAllByRole('button', { name: /Line \d+, Col \d+/i });
    expect(jumpButtons.length).toBeGreaterThan(0);
    await user.click(jumpButtons[0]!);

    // Tab switched to Invoice & XML
    expect(screen.getByRole('tab', { name: /Invoice & XML/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Structured preview renders seller, buyer, lines, VAT, totals
    expect(screen.getByText('DEMO Faulty Vendor Ltd.')).toBeInTheDocument();
    expect(screen.getByText('DEMO Missing Country Corp.')).toBeInTheDocument();
    expect(screen.getByText('Sample Line with Mismatched Unit Price')).toBeInTheDocument();
    expect(screen.getByText('240.00 EUR')).toBeInTheDocument();

    // XML Source Viewer highlights the jumped line
    const highlighted = document.querySelector('[data-highlighted="true"]');
    expect(highlighted).not.toBeNull();

    // Jump chip inside XML Source Viewer switches highlight to BR-S-09 line
    const brS09Chip = screen.getByRole('button', { name: /BR-S-09 \(L\d+\)/i });
    await user.click(brS09Chip);
    const updatedHighlight = document.querySelector('[data-highlighted="true"]');
    expect(updatedHighlight).not.toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(/BR-S-09/);
  });

  it('shows crisp fallback notice when XML cannot be parsed into invoice preview while still showing XML source', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Paste Raw XML/i }));
    const textarea = screen.getByLabelText(/Paste XML document/i);
    await user.type(textarea, '<UnknownRoot><Child/></UnknownRoot>');
    await user.click(screen.getByRole('button', { name: /Validate Pasted XML/i }));

    await waitFor(() => {
      expect(screen.getByText('FMT-001')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Line \d+, Col \d+/i }));
    expect(
      screen.getByText(/Structured Preview Unavailable/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Line-numbered XML source code/i })).toBeInTheDocument();
  });
});
