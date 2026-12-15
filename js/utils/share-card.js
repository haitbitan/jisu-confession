import { getCategoryPalette } from './category-theme.js';
import {
  createTextElement,
  formatConfessionId,
  formatDisplayDate,
  showToast,
} from './validation.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function buildShareSvg() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('share-btn-icon');

  const addPath = (d) => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  };

  addPath('M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8');
  addPath('M16 6l-4-4-4 4');
  addPath('M12 2v13');
  return svg;
}

function wrapParagraphs(ctx, text, maxWidth) {
  const rawParagraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const lines = [];

  for (const para of rawParagraphs) {
    if (para.trim() === '') {
      lines.push('');
      continue;
    }

    const words = para.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      if (!word) continue;
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
          currentLine = '';
        }

        // Break very long unbroken tokens (e.g. URLs) cleanly across lines
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const char of word) {
            if (ctx.measureText(chunk + char).width <= maxWidth) {
              chunk += char;
            } else {
              if (chunk) lines.push(chunk);
              chunk = char;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export async function renderConfessionShareImage(confession) {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with fallback fonts if font loading settles with an error
    }
  }

  // Strict 4:5 Instagram Portrait Post Ratio (1080 x 1350)
  const canvasWidth = 1080;
  const canvasHeight = 1350;
  const outerPad = 48;
  const cardX = outerPad;
  const cardY = outerPad;
  const cardWidth = canvasWidth - outerPad * 2; // 984
  const cardHeight = canvasHeight - outerPad * 2; // 1254
  const cardRadius = 42;

  const innerPadX = 84;
  const topHeaderY = cardY + 80;
  const footerY = cardY + cardHeight - 80;
  const maxTextBottom = footerY - 64;
  const availableBodyHeight = maxTextBottom - (topHeaderY + 120);

  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) {
    throw new Error('Canvas 2D rendering is unavailable in this browser.');
  }

  const fontSteps = [
    { size: 66, lineHeight: 90 },
    { size: 58, lineHeight: 80 },
    { size: 50, lineHeight: 70 },
    { size: 43, lineHeight: 60 },
    { size: 37, lineHeight: 52 },
    { size: 32, lineHeight: 45 },
    { size: 28, lineHeight: 40 },
    { size: 24, lineHeight: 35 },
  ];

  const totalTextLength = typeof confession.content === 'string' ? confession.content.trim().length : 0;
  const useDisplaySerif = totalTextLength <= 180;
  const bodyFontFamily = useDisplaySerif
    ? '"Fraunces", Georgia, serif'
    : '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const bodyFontWeight = useDisplaySerif ? 500 : 400;

  let startIndex = 0;
  if (totalTextLength > 1300) startIndex = 5;
  else if (totalTextLength > 900) startIndex = 4;
  else if (totalTextLength > 600) startIndex = 3;
  else if (totalTextLength > 320) startIndex = 2;
  else if (totalTextLength > 160) startIndex = 1;

  const textMaxWidth = cardWidth - innerPadX * 2;
  let selectedFont = fontSteps[fontSteps.length - 1];
  let wrappedLines = [];

  for (let i = startIndex; i < fontSteps.length; i += 1) {
    const step = fontSteps[i];
    const candidateFont = `${bodyFontWeight} ${step.size}px ${bodyFontFamily}`;
    measureCtx.font = candidateFont;
    const lines = wrapParagraphs(measureCtx, confession.content, textMaxWidth);
    if (lines.length * step.lineHeight <= availableBodyHeight || i === fontSteps.length - 1) {
      selectedFont = step;
      wrappedLines = lines;
      break;
    }
  }

  const bodyFont = `${bodyFontWeight} ${selectedFont.size}px ${bodyFontFamily}`;
  const bodyLineHeight = selectedFont.lineHeight;
  const bodyBlockHeight = wrappedLines.length * bodyLineHeight;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize image canvas.');
  }

  const palette = getCategoryPalette(confession.categories);

  // Outer liquid glass background with rich multi-stop category gradients and glowing orbs
  const bgGrad = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
  bgGrad.addColorStop(0, palette.tint);
  bgGrad.addColorStop(0.35, '#F9F4EB');
  bgGrad.addColorStop(0.7, palette.mat);
  bgGrad.addColorStop(1, '#EFE7DA');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Organic glowing liquid glass orbs in the background
  ctx.save();
  const orb1 = ctx.createRadialGradient(250, 300, 20, 250, 300, 450);
  orb1.addColorStop(0, palette.tint);
  orb1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const orb2 = ctx.createRadialGradient(850, 1050, 30, 850, 1050, 500);
  orb2.addColorStop(0, palette.accentDark);
  orb2.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.restore();

  // Card drop shadow + frosted liquid glass translucent surface
  ctx.save();
  ctx.shadowColor = 'rgba(28, 25, 23, 0.16)';
  ctx.shadowBlur = 52;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  const cardFillGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardHeight);
  cardFillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
  cardFillGrad.addColorStop(0.5, 'rgba(255, 254, 252, 0.72)');
  cardFillGrad.addColorStop(1, 'rgba(250, 246, 240, 0.78)');
  ctx.fillStyle = cardFillGrad;
  ctx.fill();
  ctx.restore();

  // Clip interior elements cleanly to rounded card geometry
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  ctx.clip();

  // Inner liquid glass tint overlay
  ctx.save();
  const innerTint = ctx.createRadialGradient(cardX + cardWidth / 2, cardY + cardHeight / 2, 50, cardX + cardWidth / 2, cardY + cardHeight / 2, cardWidth * 0.7);
  innerTint.addColorStop(0, palette.tint);
  innerTint.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = innerTint;
  ctx.fillRect(cardX, cardY, cardWidth, cardHeight);
  ctx.restore();

  // Specular frosted glass top reflection highlight
  ctx.save();
  const specGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + 240);
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = specGrad;
  ctx.fillRect(cardX, cardY, cardWidth, 240);
  ctx.restore();

  // Top Header: Category Tag & Confession ID (Larger, crisper secondary text)
  const leftX = cardX + innerPadX;
  const rightX = cardX + cardWidth - innerPadX;
  const idLabel = formatConfessionId(confession.id);
  const categoryLabel =
    confession.categories && confession.categories.name ? confession.categories.name.toUpperCase() : 'CONFESSION';

  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.accent;
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(categoryLabel, leftX, topHeaderY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#57534E';
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.fillText(idLabel, rightX, topHeaderY);
  ctx.textAlign = 'left';

  // Centered confession quote typography
  const centerX = cardX + cardWidth / 2;
  const extraSpace = Math.max(0, availableBodyHeight - bodyBlockHeight);
  let cursorY = topHeaderY + 104 + Math.floor(extraSpace * 0.42);

  ctx.font = bodyFont;
  ctx.fillStyle = '#1C1917';
  ctx.textAlign = 'center';

  for (const line of wrappedLines) {
    if (cursorY + bodyLineHeight > maxTextBottom) break;
    if (line !== '') {
      ctx.fillText(line, centerX, cursorY);
    }
    cursorY += bodyLineHeight;
  }
  ctx.textAlign = 'left';

  // Bottom Footer: Institute watermark and date (Enlarged for high legibility)
  const dateLabel = formatDisplayDate(confession.created_at);

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 32px "Fraunces", Georgia, serif';
  ctx.fillText('JISU Confession', leftX, footerY);

  if (dateLabel) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#57534E';
    ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(dateLabel, rightX, footerY + 2);
    ctx.textAlign = 'left';
  }

  ctx.restore();

  // Perimeter hairline accent border in category palette color
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Unable to export share image.'));
    }, 'image/png');
  });

  const filename = `jisu-confession-${idLabel.replace('#', '').toLowerCase()}.png`;
  return { blob, filename };
}

let shareModalRefs = null;

function ensureShareModal(toastRegion) {
  if (shareModalRefs) return shareModalRefs;

  const backdrop = createTextElement('div', 'modal-backdrop modal-backdrop--compact');
  backdrop.id = 'share-card-modal';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'share-card-modal-title');
  backdrop.setAttribute('aria-hidden', 'true');

  const dialog = createTextElement('div', 'modal-dialog share-modal-dialog');

  const header = createTextElement('div', 'modal-header');
  const title = createTextElement('h2', 'modal-title', 'Share Card');
  title.id = 'share-card-modal-title';

  const closeBtn = createTextElement('button', 'modal-close share-modal-close');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close share card dialog');
  const closeSvg = document.createElementNS(SVG_NS, 'svg');
  closeSvg.setAttribute('viewBox', '0 0 24 24');
  closeSvg.setAttribute('fill', 'none');
  closeSvg.setAttribute('stroke', 'currentColor');
  closeSvg.setAttribute('stroke-width', '2.25');
  closeSvg.setAttribute('stroke-linecap', 'round');
  closeSvg.setAttribute('aria-hidden', 'true');
  const closePath = document.createElementNS(SVG_NS, 'path');
  closePath.setAttribute('d', 'M18 6 6 18M6 6l12 12');
  closeSvg.appendChild(closePath);
  closeBtn.appendChild(closeSvg);

  header.appendChild(title);
  header.appendChild(closeBtn);

  const body = createTextElement('div', 'modal-body');

  const previewWrap = createTextElement('div', 'share-preview-frame');
  const previewImg = document.createElement('img');
  previewImg.className = 'share-preview-image';
  previewImg.alt = 'Generated confession card image preview';
  previewWrap.appendChild(previewImg);

  body.appendChild(previewWrap);

  const footer = createTextElement('div', 'modal-footer share-modal-footer');
  const copyImgBtn = createTextElement('button', 'btn btn-secondary btn-sm', 'Copy');
  copyImgBtn.type = 'button';
  copyImgBtn.setAttribute('aria-label', 'Copy confession card image');

  const downloadBtn = createTextElement('button', 'btn btn-secondary btn-sm', 'Save PNG');
  downloadBtn.type = 'button';
  downloadBtn.setAttribute('aria-label', 'Download confession card as PNG');

  const nativeShareBtn = createTextElement('button', 'btn btn-primary btn-sm', 'Share');
  nativeShareBtn.type = 'button';
  nativeShareBtn.setAttribute('aria-label', 'Share confession card image');

  footer.appendChild(copyImgBtn);
  footer.appendChild(downloadBtn);
  footer.appendChild(nativeShareBtn);

  dialog.appendChild(header);
  dialog.appendChild(body);
  dialog.appendChild(footer);
  backdrop.appendChild(dialog);
  document.body.appendChild(backdrop);

  let currentState = {
    objectUrl: null,
    blob: null,
    filename: 'jisu-confession.png',
    confessionIdLabel: '',
    lastFocused: null,
  };

  const closeModal = () => {
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (currentState.objectUrl) {
      URL.revokeObjectURL(currentState.objectUrl);
      currentState.objectUrl = null;
      previewImg.removeAttribute('src');
    }
    if (currentState.lastFocused && typeof currentState.lastFocused.focus === 'function') {
      currentState.lastFocused.focus();
    }
  };

  closeBtn.addEventListener('click', closeModal);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && backdrop.classList.contains('is-open')) {
      closeModal();
    }
  });

  downloadBtn.addEventListener('click', () => {
    if (!currentState.objectUrl) return;
    const anchor = document.createElement('a');
    anchor.href = currentState.objectUrl;
    anchor.download = currentState.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    showToast(toastRegion, 'Confession card image downloaded.', 'success');
  });

  copyImgBtn.addEventListener('click', async () => {
    if (!currentState.blob) return;
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard || !navigator.clipboard.write) {
      showToast(toastRegion, 'Image clipboard copy is unavailable here. Use Download PNG instead.', 'info');
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': currentState.blob })]);
      showToast(toastRegion, 'Confession card image copied to clipboard.', 'success');
    } catch {
      showToast(toastRegion, 'Browser blocked image copy. Use Download PNG instead.', 'info');
    }
  });

  nativeShareBtn.addEventListener('click', async () => {
    if (!currentState.blob) return;
    const file = new File([currentState.blob], currentState.filename, { type: 'image/png' });
    const canShareFile =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] });

    if (canShareFile) {
      try {
        await navigator.share({
          files: [file],
          title: `JISU Confession ${currentState.confessionIdLabel}`,
          text: `Read ${currentState.confessionIdLabel} on JISU Confession`,
        });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    // Fallback when native file sharing is unavailable (e.g. desktop / embedded preview)
    const anchor = document.createElement('a');
    anchor.href = currentState.objectUrl;
    anchor.download = currentState.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    showToast(toastRegion, 'Native file share is unavailable in this browser — image downloaded instead.', 'info');
  });

  shareModalRefs = {
    openWithImage({ blob, filename, confession, toastEl }) {
      if (currentState.objectUrl) {
        URL.revokeObjectURL(currentState.objectUrl);
      }
      const objectUrl = URL.createObjectURL(blob);

      currentState = {
        objectUrl,
        blob,
        filename,
        confessionIdLabel: formatConfessionId(confession.id),
        lastFocused: document.activeElement,
      };

      previewImg.src = objectUrl;
      const canCopyImg = typeof ClipboardItem !== 'undefined' && Boolean(navigator.clipboard?.write);
      copyImgBtn.classList.toggle('hidden', !canCopyImg);

      backdrop.classList.add('is-open');
      backdrop.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      closeBtn.focus();

      if (toastEl) {
        toastRegion = toastEl;
      }
    },
  };

  return shareModalRefs;
}

export async function openShareCardModal(confession, { toastRegion } = {}) {
  const modal = ensureShareModal(toastRegion);
  const { blob, filename } = await renderConfessionShareImage(confession);
  modal.openWithImage({ blob, filename, confession, toastEl: toastRegion });
}
