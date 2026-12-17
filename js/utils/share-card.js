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

function drawInstagramFooterIcons(ctx, startX, centerY) {
  ctx.save();
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Filled Strawberry Heart
  ctx.save();
  ctx.translate(startX, centerY - 17);
  ctx.scale(1.45, 1.45);
  ctx.beginPath();
  ctx.moveTo(12, 21.35);
  ctx.bezierCurveTo(10.55, 20.03, 2, 14.36, 2, 8.5);
  ctx.bezierCurveTo(2, 5.42, 4.42, 3, 7.5, 3);
  ctx.bezierCurveTo(9.24, 3, 10.91, 3.81, 12, 5.09);
  ctx.bezierCurveTo(13.09, 3.81, 14.76, 3, 16.5, 3);
  ctx.bezierCurveTo(19.58, 3, 22, 5.42, 22, 8.5);
  ctx.bezierCurveTo(22, 14.36, 13.45, 20.03, 12, 21.35);
  ctx.closePath();
  ctx.fillStyle = '#D32F53';
  ctx.fill();
  ctx.restore();

  // 2. Comment Bubble
  ctx.save();
  ctx.translate(startX + 58, centerY - 17);
  ctx.scale(1.42, 1.42);
  ctx.strokeStyle = '#3B1C24';
  ctx.beginPath();
  ctx.moveTo(21, 11.5);
  ctx.bezierCurveTo(21, 16.47, 16.97, 20.5, 12, 20.5);
  ctx.bezierCurveTo(10.56, 20.5, 9.19, 20.16, 7.98, 19.56);
  ctx.lineTo(3, 21);
  ctx.lineTo(4.56, 16.52);
  ctx.bezierCurveTo(3.58, 15.08, 3, 13.35, 3, 11.5);
  ctx.bezierCurveTo(3, 6.53, 7.03, 2.5, 12, 2.5);
  ctx.bezierCurveTo(16.97, 2.5, 21, 6.53, 21, 11.5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // 3. Paper-Plane Share
  ctx.save();
  ctx.translate(startX + 116, centerY - 17);
  ctx.scale(1.42, 1.42);
  ctx.strokeStyle = '#3B1C24';
  ctx.beginPath();
  ctx.moveTo(22, 2);
  ctx.lineTo(11, 13);
  ctx.moveTo(22, 2);
  ctx.lineTo(15, 22);
  ctx.lineTo(11, 13);
  ctx.lineTo(2, 9);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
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
  const cardX = 60;
  const cardY = 72;
  const cardWidth = canvasWidth - cardX * 2; // 960
  const cardHeight = canvasHeight - cardY * 2; // 1206
  const cardRadius = 48;

  const innerPadX = 76;
  const leftX = cardX + innerPadX; // 136
  const rightX = cardX + cardWidth - innerPadX; // 944
  const macBarHeight = 82;
  const postHeaderHeight = 132;
  const bodyTopY = cardY + macBarHeight + postHeaderHeight + 48; // 334
  const footerLineY = cardY + cardHeight - 138; // 1140
  const maxTextBottom = footerLineY - 46; // 1094
  const availableBodyHeight = maxTextBottom - bodyTopY; // 760

  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) {
    throw new Error('Canvas 2D rendering is unavailable in this browser.');
  }

  const fontSteps = [
    { size: 62, lineHeight: 86 },
    { size: 54, lineHeight: 76 },
    { size: 46, lineHeight: 65 },
    { size: 40, lineHeight: 56 },
    { size: 35, lineHeight: 50 },
    { size: 31, lineHeight: 44 },
    { size: 27, lineHeight: 38 },
    { size: 24, lineHeight: 34 },
  ];

  const totalTextLength = typeof confession.content === 'string' ? confession.content.trim().length : 0;
  const useDisplaySerif = totalTextLength <= 200;
  const bodyFontFamily = useDisplaySerif
    ? '"Fraunces", Georgia, serif'
    : '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  const bodyFontWeight = useDisplaySerif ? 500 : 400;

  let startIndex = 0;
  if (totalTextLength > 1300) startIndex = 5;
  else if (totalTextLength > 900) startIndex = 4;
  else if (totalTextLength > 600) startIndex = 3;
  else if (totalTextLength > 320) startIndex = 2;
  else if (totalTextLength > 170) startIndex = 1;

  const textMaxWidth = cardWidth - innerPadX * 2; // 808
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

  // 1. Strawberry-Milk + Category-Tinted Ambient Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
  bgGrad.addColorStop(0, '#FFF7F9');
  bgGrad.addColorStop(0.38, '#FFEBF0');
  bgGrad.addColorStop(0.75, '#FCE1EA');
  bgGrad.addColorStop(1, '#F8D4E0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Soft radial light blooms
  ctx.save();
  const orb1 = ctx.createRadialGradient(200, 180, 20, 200, 180, 520);
  orb1.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  orb1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const orb2 = ctx.createRadialGradient(880, 1140, 30, 880, 1140, 540);
  orb2.addColorStop(0, palette.accent);
  orb2.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.restore();

  // 2. macOS + iOS Frosted Liquid Glass Card Shell
  ctx.save();
  ctx.shadowColor = 'rgba(59, 28, 36, 0.14)';
  ctx.shadowBlur = 56;
  ctx.shadowOffsetY = 22;
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  const cardFillGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardHeight);
  cardFillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  cardFillGrad.addColorStop(0.55, 'rgba(255, 252, 253, 0.90)');
  cardFillGrad.addColorStop(1, 'rgba(255, 245, 248, 0.92)');
  ctx.fillStyle = cardFillGrad;
  ctx.fill();
  ctx.restore();

  // Clip interior elements cleanly inside card radius
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  ctx.clip();

  // 3. macOS Window Titlebar Strip
  ctx.fillStyle = 'rgba(255, 253, 254, 0.72)';
  ctx.fillRect(cardX, cardY, cardWidth, macBarHeight);

  const barCenterY = cardY + macBarHeight / 2;
  const macDots = [
    { x: leftX - 10, color: '#FF5F57' },
    { x: leftX + 20, color: '#FEBC2E' },
    { x: leftX + 50, color: '#28C840' },
  ];
  for (const dot of macDots) {
    ctx.beginPath();
    ctx.arc(dot.x, barCenterY, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = dot.color;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.stroke();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8C5564';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PHARMA CONFESSION · JISU', rightX, barCenterY);
  ctx.textAlign = 'left';

  // Hairline divider below macOS titlebar
  ctx.strokeStyle = 'rgba(189, 52, 94, 0.11)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX, cardY + macBarHeight);
  ctx.lineTo(cardX + cardWidth, cardY + macBarHeight);
  ctx.stroke();

  // 4. Instagram Story-Ring Post Header
  const headerTopY = cardY + macBarHeight;
  const headerGrad = ctx.createLinearGradient(cardX, headerTopY, cardX, headerTopY + postHeaderHeight);
  headerGrad.addColorStop(0, palette.tint);
  headerGrad.addColorStop(1, 'rgba(255, 253, 253, 0.35)');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, headerTopY, cardWidth, postHeaderHeight);

  const avatarR = 36;
  const avatarCx = leftX + avatarR;
  const avatarCy = headerTopY + postHeaderHeight / 2;

  // Story-ring outer gradient border
  const ringGrad = ctx.createLinearGradient(
    avatarCx - avatarR,
    avatarCy - avatarR,
    avatarCx + avatarR,
    avatarCy + avatarR
  );
  ringGrad.addColorStop(0, palette.accent);
  ringGrad.addColorStop(1, '#F4728E');
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();

  // White inner spacer ring
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR - 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFDFD';
  ctx.fill();

  // Category tinted inner circle
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR - 8, 0, Math.PI * 2);
  ctx.fillStyle = palette.tint;
  ctx.fill();

  // Monogram letter inside avatar
  const rawCatName =
    confession.categories && confession.categories.name ? confession.categories.name.trim() : 'Confession';
  const initialChar = rawCatName.charAt(0).toUpperCase() || 'P';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.font = '700 30px "Fraunces", Georgia, serif';
  ctx.fillText(initialChar, avatarCx, avatarCy + 1);
  ctx.textAlign = 'left';

  // Category + Date + Confession ID beside avatar
  const metaX = leftX + avatarR * 2 + 24;
  const idLabel = formatConfessionId(confession.id);
  const dateLabel = formatDisplayDate(confession.created_at);

  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.accent;
  ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(rawCatName, metaX, headerTopY + 32);

  if (dateLabel) {
    const catWidth = ctx.measureText(rawCatName).width;
    ctx.fillStyle = '#6B3D4A';
    ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`  ·  ${dateLabel}`, metaX + catWidth, headerTopY + 35);
  }

  ctx.fillStyle = '#8C5564';
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText(idLabel, metaX, headerTopY + 74);

  // Hairline divider below post header
  ctx.strokeStyle = 'rgba(189, 52, 94, 0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX, headerTopY + postHeaderHeight);
  ctx.lineTo(cardX + cardWidth, headerTopY + postHeaderHeight);
  ctx.stroke();

  // 5. Editorial Confession Body
  // Subtle opening quote watermark
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = palette.accent;
  ctx.font = '700 116px "Fraunces", Georgia, serif';
  ctx.textBaseline = 'top';
  ctx.fillText('“', leftX - 8, bodyTopY - 34);
  ctx.restore();

  const centerX = cardX + cardWidth / 2;
  const extraSpace = Math.max(0, availableBodyHeight - bodyBlockHeight);
  let cursorY = bodyTopY + Math.floor(extraSpace * 0.44);

  ctx.font = bodyFont;
  ctx.fillStyle = '#3B1C24';
  ctx.textBaseline = 'top';
  ctx.textAlign = useDisplaySerif ? 'center' : 'left';
  const textDrawX = useDisplaySerif ? centerX : leftX;

  for (const line of wrappedLines) {
    if (cursorY + bodyLineHeight > maxTextBottom) break;
    if (line !== '') {
      ctx.fillText(line, textDrawX, cursorY);
    }
    cursorY += bodyLineHeight;
  }
  ctx.textAlign = 'left';

  // 6. Instagram-Style Bottom Footer Bar
  ctx.strokeStyle = 'rgba(189, 52, 94, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, footerLineY);
  ctx.lineTo(rightX, footerLineY);
  ctx.stroke();

  const footerCenterY = footerLineY + (cardY + cardHeight - footerLineY) / 2;
  drawInstagramFooterIcons(ctx, leftX, footerCenterY);

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#3B1C24';
  ctx.font = 'italic 700 32px "Fraunces", Georgia, serif';
  ctx.fillText('Pharma Confession', rightX, footerLineY + 32);

  ctx.fillStyle = '#8C5564';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('JIS University · Department of Pharmacy', rightX, footerLineY + 74);
  ctx.textAlign = 'left';

  ctx.restore();

  // Crisp inner white highlight + outer category hairline border
  drawRoundedRect(ctx, cardX + 1.5, cardY + 1.5, cardWidth - 3, cardHeight - 3, cardRadius - 1.5);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, cardRadius);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Unable to export share image.'));
    }, 'image/png');
  });

  const filename = `pharma-confession-${idLabel.replace('#', '').toLowerCase()}.png`;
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
  const title = createTextElement('h2', 'modal-title', 'Share Story Card');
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
    filename: 'pharma-confession.png',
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
          title: `Pharma Confession ${currentState.confessionIdLabel}`,
          text: `Read ${currentState.confessionIdLabel} on Pharma Confession`,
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
