import { inject, Injectable, InjectionToken } from '@angular/core';
import { createWorker } from 'tesseract.js';

export interface PriceTagScanResult {
  price?: number;
  rawText: string;
  confidence?: number;
}

export interface PriceTagScannerAdapter {
  scanPriceTag(file: File): Promise<PriceTagScanResult>;
}

export const PRICE_TAG_SCANNER_ADAPTER = new InjectionToken<PriceTagScannerAdapter>(
  'PRICE_TAG_SCANNER_ADAPTER',
  {
    providedIn: 'root',
    factory: () => new TesseractPriceTagScannerAdapter(),
  },
);

export class TesseractPriceTagScannerAdapter implements PriceTagScannerAdapter {
  async scanPriceTag(file: File): Promise<PriceTagScanResult> {
    const worker = await createWorker('eng');
    try {
      const result = await worker.recognize(file);
      const rawText = result.data.text.trim();
      const confidence = result.data.confidence;
      const price = extractDetectedPrice(rawText);
      return { price, rawText, confidence };
    } finally {
      await worker.terminate();
    }
  }
}

@Injectable({ providedIn: 'root' })
export class PriceTagScannerService implements PriceTagScannerAdapter {
  private readonly adapter = inject(PRICE_TAG_SCANNER_ADAPTER);

  scanPriceTag(file: File): Promise<PriceTagScanResult> {
    return this.adapter.scanPriceTag(file);
  }
}

function extractDetectedPrice(text: string): number | undefined {
  const matches = text.match(/(?:₱|PHP)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:PHP)/gi);
  for (const match of matches ?? []) {
    const numeric = match.match(/[0-9][0-9,]*(?:\.[0-9]{1,2})?/)?.[0];
    if (!numeric) continue;
    const value = Number(numeric.replace(/,/g, ''));
    if (Number.isFinite(value) && value >= 0) return value;
  }
  return undefined;
}
