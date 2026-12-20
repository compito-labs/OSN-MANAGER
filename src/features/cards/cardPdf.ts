import { jsPDF } from 'jspdf';
import { CARD_H, CARD_W, renderCard, type CardInput } from './cardCanvas';

const MM_W = 85.6; // ISO/IEC 7810 ID-1 card size
const MM_H = 54;

export async function cardDataUrl(input: CardInput): Promise<string> {
  return (await renderCard(input)).toDataURL('image/jpeg', 0.92);
}

/** 1 card -> card-sized PDF. 2+ cards -> A4 sheets with 2 x 4 cards (8 per page). */
export async function downloadCards(items: CardInput[], filename: string): Promise<void> {
  if (items.length === 0) return;
  if (items.length === 1) {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [MM_W, MM_H] });
    doc.addImage(await cardDataUrl(items[0]), 'JPEG', 0, 0, MM_W, MM_H);
    doc.save(filename);
    return;
  }
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const gapX = (210 - 2 * MM_W) / 3;
  const gapY = 8;
  const top = (297 - 4 * MM_H - 3 * gapY) / 2;
  for (let i = 0; i < items.length; i++) {
    const slot = i % 8;
    if (i > 0 && slot === 0) doc.addPage();
    const x = gapX + (slot % 2) * (MM_W + gapX);
    const y = top + Math.floor(slot / 2) * (MM_H + gapY);
    doc.addImage(await cardDataUrl(items[i]), 'JPEG', x, y, MM_W, MM_H);
    doc.setDrawColor(190);
    doc.setLineWidth(0.1);
    doc.rect(x, y, MM_W, MM_H);
  }
  doc.save(filename);
}

export { CARD_H, CARD_W };
