import QRCode from 'qrcode';
import type { BranchType, OrderReceipt, PartnerAcknowledgmentRecord } from '../types/himara';
import { getBranchRegulationSpec } from '../data/himaraLegalCharter';
import { getApiBaseUrl } from './apiClient';

export interface QrReceiptMetadata {
  receiptId: string;
  brandLabel: string;
  branches: string[];
  holderName: string;
  amountLabel: string;
  dateLabel: string;
  statusLabel: string;
  verificationCode: string;
  verificationUrl: string;
  qrPayloadText: string;
  regulationHeader: string;
  regulationGuarantee: string;
  regulationClause: string;
}

export function resolveBrandNameFromBranch(branch: BranchType | string): string {
  return getBranchRegulationSpec(branch).branchName;
}

export function computeClientVerificationFingerprint(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i + 1) << 3);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `HIM-QR-${partA}-${partB}`;
}

export function resolveBaseOrigin(preferredOrigin?: string): string {
  if (preferredOrigin && /^https?:\/\//i.test(preferredOrigin)) {
    return preferredOrigin.replace(/\/$/, '');
  }
  const configuredApi = getApiBaseUrl();
  if (configuredApi) {
    return configuredApi.replace(/\/$/, '');
  }
  if (
    typeof window !== 'undefined' &&
    window.location?.origin &&
    !/^https?:\/\/localhost(:\d+)?$/i.test(window.location.origin)
  ) {
    return window.location.origin.replace(/\/$/, '');
  }
  return 'https://himara-render.onrender.com';
}

export function buildOrderReceiptQrMetadata(
  receipt: OrderReceipt,
  preferredOrigin?: string
): QrReceiptMetadata {
  const uniqueBrands = Array.from(
    new Set(receipt.items.map((it) => resolveBrandNameFromBranch(it.branch)))
  );
  const primaryBranchSpec = getBranchRegulationSpec(receipt.items[0]?.branch || 'render');
  const brandLabel =
    uniqueBrands.length > 0 ? uniqueBrands.join(' · ') : 'Himara Render';
  const amountLabel =
    receipt.totalUsd === 0 ? '0,00 $ (Gratuit)' : `${receipt.totalUsd.toFixed(2)} USD`;
  const statusLabel = receipt.status || 'Confirmée';
  const rawSeed = `${receipt.id}|${receipt.buyerName}|${receipt.totalUsd}|${receipt.date}|${brandLabel}`;
  const verificationCode = computeClientVerificationFingerprint(rawSeed);
  const origin = resolveBaseOrigin(preferredOrigin);

  const verificationUrl = receipt.orderToken
    ? `${origin}/api/orders/${encodeURIComponent(receipt.id)}/receipt?token=${encodeURIComponent(
        receipt.orderToken
      )}&sig=${encodeURIComponent(verificationCode)}`
    : `${origin}/api/receipts/verify?id=${encodeURIComponent(
        receipt.id
      )}&brand=${encodeURIComponent(brandLabel)}&holder=${encodeURIComponent(
        receipt.buyerName
      )}&amount=${encodeURIComponent(amountLabel)}&date=${encodeURIComponent(
        receipt.date
      )}&sig=${encodeURIComponent(verificationCode)}`;

  return {
    receiptId: receipt.id,
    brandLabel,
    branches: uniqueBrands,
    holderName: receipt.buyerName,
    amountLabel,
    dateLabel: receipt.date,
    statusLabel,
    verificationCode,
    verificationUrl,
    qrPayloadText: verificationUrl,
    regulationHeader: primaryBranchSpec.receiptHeader,
    regulationGuarantee: primaryBranchSpec.receiptGuarantee,
    regulationClause: primaryBranchSpec.receiptFooterClause,
  };
}

export function buildPartnerAckQrMetadata(
  ack: PartnerAcknowledgmentRecord,
  preferredOrigin?: string
): QrReceiptMetadata {
  const spec = getBranchRegulationSpec(ack.branchId || ack.branchName);
  const brandLabel = spec.branchName;
  const verificationCode = computeClientVerificationFingerprint(
    `${ack.referenceCode}|${ack.partnerName}|${ack.itemTitle}|${ack.dateTime}`
  );
  const origin = resolveBaseOrigin(preferredOrigin);
  const verificationUrl = `${origin}/api/receipts/verify?id=${encodeURIComponent(
    ack.referenceCode
  )}&brand=${encodeURIComponent(brandLabel)}&holder=${encodeURIComponent(
    ack.partnerName
  )}&amount=${encodeURIComponent(ack.operationType)}&date=${encodeURIComponent(
    ack.dateTime
  )}&sig=${encodeURIComponent(verificationCode)}`;

  return {
    receiptId: ack.referenceCode,
    brandLabel,
    branches: [brandLabel],
    holderName: ack.partnerName,
    amountLabel: ack.commissionFormula || 'Officiel',
    dateLabel: ack.dateTime,
    statusLabel: ack.status,
    verificationCode,
    verificationUrl,
    qrPayloadText: verificationUrl,
    regulationHeader: spec.receiptHeader,
    regulationGuarantee: spec.receiptGuarantee,
    regulationClause: spec.receiptFooterClause,
  };
}

export interface GenericDocumentQrInput {
  id: string;
  branch: string;
  holderName: string;
  amountOrType: string;
  dateLabel: string;
  statusLabel?: string;
}

export function buildGenericDocumentQrMetadata(
  docInput: GenericDocumentQrInput,
  preferredOrigin?: string
): QrReceiptMetadata {
  const spec = getBranchRegulationSpec(docInput.branch);
  const verificationCode = computeClientVerificationFingerprint(
    `${docInput.id}|${docInput.holderName}|${docInput.amountOrType}|${docInput.dateLabel}`
  );
  const origin = resolveBaseOrigin(preferredOrigin);
  const verificationUrl = `${origin}/api/receipts/verify?id=${encodeURIComponent(
    docInput.id
  )}&brand=${encodeURIComponent(spec.branchName)}&holder=${encodeURIComponent(
    docInput.holderName
  )}&amount=${encodeURIComponent(docInput.amountOrType)}&date=${encodeURIComponent(
    docInput.dateLabel
  )}&sig=${encodeURIComponent(verificationCode)}`;

  return {
    receiptId: docInput.id,
    brandLabel: spec.branchName,
    branches: [spec.branchName],
    holderName: docInput.holderName,
    amountLabel: docInput.amountOrType,
    dateLabel: docInput.dateLabel,
    statusLabel: docInput.statusLabel || 'Officiel Himara Render',
    verificationCode,
    verificationUrl,
    qrPayloadText: verificationUrl,
    regulationHeader: spec.receiptHeader,
    regulationGuarantee: spec.receiptGuarantee,
    regulationClause: spec.receiptFooterClause,
  };
}

export async function generateReceiptQrDataUrl(
  payloadText: string,
  sizePx = 240
): Promise<string> {
  return QRCode.toDataURL(payloadText, {
    width: sizePx,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0A1E15',
      light: '#FFFFFF',
    },
  });
}
