import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App';

describe('U2 validation workbench, samples, filters, and RAM guard', () => {
  it('loads all 3 DEMO samples and filters Fail/Warn/Pass and search query', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText(/No Diagnostics Yet/i)).toBeInTheDocument();

    // Load Valid UBL 2.1 sample
    await user.click(screen.getByRole('button', { name: /Valid UBL 2\.1/i }));
    await waitFor(() => {
      expect(screen.getByText('UBL 2.1 Invoice')).toBeInTheDocument();
    });
    expect(screen.getByText(/0 Fail · 0 Warn/i)).toBeInTheDocument();

    // Load Valid CII sample
    await user.click(screen.getByRole('button', { name: /Valid CII/i }));
    await waitFor(() => {
      expect(screen.getByText('UN/CEFACT CII')).toBeInTheDocument();
    });

    // Load Broken VAT/Fields sample
    await user.click(screen.getByRole('button', { name: /Broken VAT\/Fields/i }));
    await waitFor(() => {
      expect(screen.getByText('BR-S-09')).toBeInTheDocument();
    });

    // Filter to Fail only
    await user.click(screen.getByRole('button', { name: /^Fail \(/i }));
    expect(screen.getByText('BR-S-09')).toBeInTheDocument();

    // Search for BR-09
    const search = screen.getByLabelText(/Search diagnostics/i);
    await user.type(search, 'BR-09');
    expect(
      screen.getByText(/Missing mandatory Buyer postal address country code/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('BR-S-09')).not.toBeInTheDocument();
  });

  it('rejects pasted XXE payload with [XML-003]', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Paste Raw XML/i }));
    const textarea = screen.getByLabelText(/Paste XML document/i);
    await user.click(textarea);
    fireEvent.change(textarea, {
      target: {
        value: '<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe "bad">]><Invoice>&xxe;</Invoice>',
      },
    });
    await user.click(screen.getByRole('button', { name: /Validate Pasted XML/i }));

    await waitFor(() => {
      expect(screen.getByText('XML-003')).toBeInTheDocument();
    });
    expect(screen.getByText(/Rejected DOCTYPE\/DTD declaration/i)).toBeInTheDocument();
  });

  it('triggers RAM guard dialog for oversized files before calling file.text()', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText(/Choose XML e-invoice file/i) as HTMLInputElement;
    const hugeFile = new File(['<Invoice/>'], 'huge-invoice.xml', { type: 'application/xml' });
    Object.defineProperty(hugeFile, 'size', { value: 20 * 1024 * 1024 });

    fireEvent.change(input, { target: { files: [hugeFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    });
    expect(screen.getByText(/exceeds 15\.00 MB browser memory limit/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Dismiss/i }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
