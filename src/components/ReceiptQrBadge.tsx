import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, QrCode, ShieldCheck } from 'lucide-react';
import type { OrderReceipt } from '../types/himara';
import {
  buildGenericDocumentQrMetadata,
  buildOrderReceiptQrMetadata,
  generateReceiptQrDataUrl,
  type GenericDocumentQrInput,
} from '../utils/qrReceiptUtils';

interface ReceiptQrBadgeProps {
  receipt?: OrderReceipt;
  documentPayload?: GenericDocumentQrInput;
  compact?: boolean;
  darkSurface?: boolean;
}

export function ReceiptQrBadge({
  receipt,
  documentPayload,
  compact = false,
  darkSurface = false,
}: ReceiptQrBadgeProps) {
  const meta = receipt
    ? buildOrderReceiptQrMetadata(receipt)
    : buildGenericDocumentQrMetadata(
        documentPayload ?? {
          id: 'HIM-DOC',
          branch: 'render',
          holderName: 'Titulaire Himara Render',
          amountOrType: 'Document Officiel',
          dateLabel: new Date().toLocaleDateString('fr-FR'),
        }
      );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void generateReceiptQrDataUrl(meta.qrPayloadText, compact ? 160 : 240)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [meta.qrPayloadText, compact]);

  const handleCopy = () => {
    try {
      void navigator.clipboard?.writeText(meta.verificationUrl);
    } catch {
      // ignore clipboard errors
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      className={`rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-4 ${
        darkSurface
          ? 'border-[#D4A537]/50 bg-[#0B1024] text-white'
          : 'border-[#D4A537]/55 bg-[#FAF9F4] dark:bg-[#14221C] text-[#17231D] dark:text-[#F4F3EB]'
      }`}
    >
      <div className="shrink-0 bg-white p-2 rounded-xl border border-[#D4A537]/60 shadow-sm">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`Code QR de vérification pour le reçu ${meta.receiptId}`}
            className={compact ? 'w-20 h-20 block' : 'w-28 h-28 sm:w-32 sm:h-32 block'}
          />
        ) : (
          <div
            className={`${compact ? 'w-20 h-20' : 'w-28 h-28'} flex items-center justify-center text-[#113B2B]`}
          >
            <QrCode className="w-8 h-8" />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#D4A537]">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Code QR Officiel · {meta.brandLabel} (Himara Render)</span>
        </div>
        <div className="text-xs sm:text-sm font-bold truncate">
          Document {meta.receiptId} · {meta.amountLabel}
        </div>
        <div
          className={`font-mono text-[11px] break-all ${
            darkSurface ? 'text-[#B8C2E0]' : 'text-[#4F5B53] dark:text-[#B4BEB7]'
          }`}
        >
          Sceau : {meta.verificationCode}
        </div>
        <p
          className={`text-[11px] leading-relaxed ${
            darkSurface ? 'text-[#9AA6C8]' : 'text-[#5B675F] dark:text-[#A9B5AE]'
          }`}
        >
          {meta.regulationGuarantee}
        </p>

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
          <a
            href={meta.verificationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A537] hover:bg-[#E2B74B] text-[#0B0F1A] text-[11px] font-bold transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Vérifier en ligne</span>
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
              darkSurface
                ? 'border-white/20 hover:border-[#D4A537] text-white'
                : 'border-[#113B2B]/25 dark:border-white/20 hover:border-[#D4A537]'
            }`}
          >
            {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'Lien QR copié' : 'Copier lien QR'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
