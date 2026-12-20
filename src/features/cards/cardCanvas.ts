import QRCode from 'qrcode';
import type { Lang, TFn, Trainee } from '../../types';
import { formatDate } from '../../utils/dates';

export const CARD_W = 1011; // 85.6 x 54 mm at ~300 dpi
export const CARD_H = 638;
const FONT = '"Segoe UI","Noto Sans Arabic","Noto Naskh Arabic",Tahoma,Arial,sans-serif';
const SKY = '#38B6F0';
const SKY_D = '#1B8FCB';
const GOLD = '#C9A24A';
const INK = '#0A0C10';

export interface CardInput {
  trainee: Trainee;
  categoryCode: string;
  academy: string;
  issueDate: string;
  expiryDate: string;
  lang: Lang;
  t: TFn;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('image load failed'));
    i.src = src;
  });
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/**
 * Cards are drawn on a canvas (not with PDF text functions) so the browser's own text engine
 * shapes Arabic correctly. The canvas is then placed in the PDF as an image.
 */
export async function renderCard(d: CardInput): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas unsupported');
  const rtl = d.lang === 'ar';
  const X = (x: number, w = 0) => (rtl ? CARD_W - x - w : x); // mirror horizontally for RTL
  g.direction = rtl ? 'rtl' : 'ltr';
  g.textAlign = rtl ? 'right' : 'left';
  g.textBaseline = 'alphabetic';

  g.fillStyle = '#fff';
  g.fillRect(0, 0, CARD_W, CARD_H);
  const grad = g.createLinearGradient(0, 0, CARD_W, 0);
  grad.addColorStop(0, SKY);
  grad.addColorStop(1, SKY_D);
  g.fillStyle = grad;
  g.fillRect(0, 0, CARD_W, 150);
  g.fillStyle = GOLD;
  g.fillRect(0, 150, CARD_W, 8);

  // logo mark
  const lx = X(40, 100) + 50;
  for (const [r, col] of [[48, GOLD], [42, INK], [28, '#fff'], [14, INK]] as [number, string][]) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(lx, 75, r, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#fff';
  g.font = `800 52px ${FONT}`;
  g.fillText('OSN MANAGER', X(170), 80);
  g.font = `500 28px ${FONT}`;
  g.fillText(d.academy, X(170), 122);

  // photo
  const px = X(40, 250);
  g.save();
  roundRect(g, px, 200, 250, 310, 22);
  g.clip();
  g.fillStyle = '#E6F5FD';
  g.fillRect(px, 200, 250, 310);
  if (d.trainee.photo) {
    try {
      const img = await loadImage(d.trainee.photo);
      const k = Math.max(250 / img.width, 310 / img.height);
      g.drawImage(img, px + (250 - img.width * k) / 2, 200 + (310 - img.height * k) / 2, img.width * k, img.height * k);
    } catch {
      /* keep placeholder */
    }
  } else {
    g.fillStyle = SKY_D;
    g.textAlign = 'center';
    g.font = `800 110px ${FONT}`;
    g.fillText(d.trainee.fullName.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(''), px + 125, 390);
    g.textAlign = rtl ? 'right' : 'left';
  }
  g.restore();
  g.strokeStyle = GOLD;
  g.lineWidth = 6;
  roundRect(g, px, 200, 250, 310, 22);
  g.stroke();

  // text block
  const tx = X(310);
  g.fillStyle = INK;
  let size = 46;
  g.font = `800 ${size}px ${FONT}`;
  while (g.measureText(d.trainee.fullName).width > 650 && size > 24) {
    size -= 2;
    g.font = `800 ${size}px ${FONT}`;
  }
  g.fillText(d.trainee.fullName, tx, 262);
  g.font = `700 36px ${FONT}`;
  g.fillStyle = SKY_D;
  g.fillText(`${d.t('f.category')}: ${d.categoryCode}`, tx, 322);
  g.fillStyle = '#4A5A69';
  g.font = `500 28px ${FONT}`;
  g.fillText(`${d.t('cards.issued')}: ${formatDate(d.issueDate, d.lang)}`, tx, 382);
  g.fillText(`${d.t('f.expiry')}: ${formatDate(d.expiryDate, d.lang)}`, tx, 426);

  // QR (opposite side of the photo)
  const qr = await loadImage(await QRCode.toDataURL(`OSN:${d.trainee.regNumber}`, { margin: 1, width: 320, errorCorrectionLevel: 'M' }));
  const qx = X(CARD_W - 40 - 150, 150);
  g.fillStyle = '#fff';
  g.fillRect(qx - 6, 396, 162, 162);
  g.drawImage(qr, qx, 402, 150, 150);

  // footer
  g.fillStyle = INK;
  g.fillRect(0, 568, CARD_W, 70);
  g.fillStyle = GOLD;
  g.font = `700 38px ${FONT}`;
  g.direction = 'ltr';
  g.textAlign = rtl ? 'right' : 'left';
  g.fillText(d.trainee.regNumber, rtl ? CARD_W - 40 : 40, 615);
  g.direction = rtl ? 'rtl' : 'ltr';
  g.fillStyle = '#fff';
  g.font = `500 26px ${FONT}`;
  g.textAlign = rtl ? 'left' : 'right';
  g.fillText(d.t('cards.member'), rtl ? 40 : CARD_W - 40, 612);
  return c;
}
