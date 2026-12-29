import { useRef, useState, type DragEvent } from 'react';
import { Code2, FileUp, RotateCcw, Upload } from 'lucide-react';
import { formatByteSize } from '../core';

interface DropzoneCardProps {
  activeLabel: string | null;
  activeBytes: number | null;
  isValidating: boolean;
  onFileSelected: (file: File) => void;
  onXmlSubmitted: (xml: string, label: string) => void;
  onClear: () => void;
}

export function DropzoneCard({
  activeLabel,
  activeBytes,
  isValidating,
  onFileSelected,
  onXmlSubmitted,
  onClear,
}: DropzoneCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedXml, setPastedXml] = useState('');

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <section
      aria-labelledby="upload-heading"
      className="bg-white border border-[#E2E8F0] rounded-md p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="upload-heading" className="text-sm font-semibold text-[#0F172A]">
            Load E-Invoice XML
          </h2>
          <p className="text-xs text-[#475569]">
            Processed exclusively in browser memory (UBL 2.1 Invoice/CreditNote or UN/CEFACT CII).
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setPasteOpen((prev) => !prev)}
            aria-expanded={pasteOpen}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0F766E] hover:text-[#0F766E] transition-colors"
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{pasteOpen ? 'Hide Paste XML' : 'Paste Raw XML'}</span>
          </button>
          {activeLabel ? (
            <button
              type="button"
              onClick={() => {
                setPastedXml('');
                onClear();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          ) : null}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDragging) {
            setIsDragging(true);
          }
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`border border-dashed rounded-md p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-colors ${
          isDragging
            ? 'border-[#0F766E] bg-[#F0FDFA]'
            : 'border-[#CBD5E1] bg-[#F8FAFC]'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded border border-[#E2E8F0] bg-white text-[#0F766E] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <FileUp className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium text-[#0F172A] break-all">
              {activeLabel
                ? `Loaded: ${activeLabel}${activeBytes !== null ? ` (${formatByteSize(activeBytes)})` : ''}`
                : 'Drop an .xml e-invoice file here'}
            </div>
            <div className="text-xs text-[#475569] mt-0.5">
              {isValidating
                ? 'Running EN 16931 validation in Web Worker...'
                : 'RAM guard warns at 2.00 MB and blocks above 15.00 MB before reading.'}
            </div>
          </div>
        </div>

        <div className="shrink-0">
          <input
            ref={fileInputRef}
            id="xml-file-input"
            type="file"
            accept=".xml,text/xml,application/xml"
            aria-label="Choose XML e-invoice file"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onFileSelected(file);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded border border-[#0F766E] bg-[#0F766E] text-white hover:bg-[#0D5E57] transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Select XML File</span>
          </button>
        </div>
      </div>

      {pasteOpen ? (
        <div className="border border-[#E2E8F0] rounded-md p-3 bg-[#F8FAFC] flex flex-col gap-2">
          <label htmlFor="paste-xml-textarea" className="text-xs font-medium text-[#334155]">
            Paste XML document (validated locally via Web Worker)
          </label>
          <textarea
            id="paste-xml-textarea"
            rows={6}
            value={pastedXml}
            onChange={(e) => setPastedXml(e.target.value)}
            placeholder="<?xml version=&quot;1.0&quot; encoding=&quot;UTF-8&quot;?>&#10;<Invoice xmlns=&quot;...&quot;>...</Invoice>"
            className="w-full font-mono text-xs p-2.5 rounded border border-[#E2E8F0] bg-white text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(false)}
              className="px-2.5 py-1.5 text-xs font-medium rounded border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onXmlSubmitted(pastedXml, 'pasted-invoice.xml');
              }}
              className="px-3 py-1.5 text-xs font-medium rounded border border-[#0F766E] bg-[#0F766E] text-white hover:bg-[#0D5E57]"
            >
              Validate Pasted XML
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
