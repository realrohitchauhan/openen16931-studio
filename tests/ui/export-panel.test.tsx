import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';

describe('U4 export panel, empty/error states, privacy & beta notices', () => {
  it('renders crisp empty state before loading XML and enables all exports after valid UBL load', async () => {
    const user = userEvent.setup();
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => 'blob:mock-url');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      render(<App />);

      await user.click(screen.getByRole('tab', { name: /Export/i }));
      expect(
        screen.getByText(/No XML invoice is currently loaded/i),
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Go to Validate & Diagnostics/i }));
      await user.click(screen.getByRole('button', { name: /Valid UBL 2\.1/i }));
      await waitFor(() => {
        expect(screen.getByText('UBL 2.1 Invoice')).toBeInTheDocument();
      });

      await user.click(screen.getByRole('tab', { name: /Export/i }));
      expect(screen.getByText(/Local Blob Export · Zero Upload/i)).toBeInTheDocument();
      expect(screen.getByText(/Beta Pre-Check Notice/i)).toBeInTheDocument();

      // Inspect JSON inline
      await user.click(screen.getByRole('button', { name: /Inspect JSON/i }));
      expect(screen.getByText(/"DEMO-UBL-2026-001"/)).toBeInTheDocument();

      // Trigger HTML, JSON, XML downloads & Print/PDF
      await user.click(screen.getByRole('button', { name: /Download HTML/i }));
      expect(screen.getByText(/Downloaded openen16931-DEMO-UBL-2026-001\.html/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Download JSON/i }));
      expect(screen.getByText(/Downloaded openen16931-DEMO-UBL-2026-001\.json/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Download XML/i }));
      expect(screen.getByText(/Downloaded openen16931-DEMO-UBL-2026-001\.xml/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /Print \/ Save PDF/i }));
      expect(
        screen.getByText(/Prepared strictly escaped invoice view for browser print/i),
      ).toBeInTheDocument();

      expect(createObjectUrlSpy).toHaveBeenCalled();
      expect(anchorClickSpy).toHaveBeenCalledTimes(3);
    } finally {
      createObjectUrlSpy.mockRestore();
      revokeSpy.mockRestore();
      anchorClickSpy.mockRestore();
    }
  });

  it('disables HTML/PDF invoice sheet on fatal XML/format errors while keeping diagnostic JSON & XML export active', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Paste Raw XML/i }));
    const textarea = screen.getByLabelText(/Paste XML document/i);
    fireEvent.change(textarea, { target: { value: '<InvalidRoot/>' } });
    await user.click(screen.getByRole('button', { name: /Validate Pasted XML/i }));

    await waitFor(() => {
      expect(screen.getByText('FMT-001')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /Export/i }));
    expect(
      screen.getByText(/Printable invoice layout disabled due to XML \/ format failure/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print \/ Save PDF/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Download HTML/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Download JSON/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Download XML/i })).toBeEnabled();
  });
});
