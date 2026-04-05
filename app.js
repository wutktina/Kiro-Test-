(() => {
  // ── Navigation ──
  const landing = document.getElementById('landing');
  const pageUpload = document.getElementById('page-upload');
  const pageExplore = document.getElementById('page-explore');
  const pageDetail = document.getElementById('page-palette-detail');
  const goUpload = document.getElementById('go-upload');
  const goExplore = document.getElementById('go-explore');
  const logo = document.getElementById('logo');

  function showLanding() {
    landing.hidden = false;
    pageUpload.hidden = true;
    pageExplore.hidden = true;
    if (pageDetail) pageDetail.hidden = true;
    window.scrollTo({ top: 0 });
  }

  function showPage(page) {
    landing.hidden = true;
    pageUpload.hidden = page !== 'upload';
    pageExplore.hidden = page !== 'explore';
    if (pageDetail) pageDetail.hidden = page !== 'detail';
    window.scrollTo({ top: 0 });
  }

  if (goUpload) goUpload.addEventListener('click', () => showPage('upload'));
  if (goExplore) goExplore.addEventListener('click', () => showPage('explore'));
  if (logo) logo.addEventListener('click', showLanding);

  document.querySelectorAll('[data-back]').forEach(btn => {
    btn.addEventListener('click', showLanding);
  });

  const detailBack = document.getElementById('detail-back');
  if (detailBack) detailBack.addEventListener('click', () => showPage('explore'));

  const uploadArea = document.getElementById('upload-area');
  const fileInput = document.getElementById('file-input');
  const resultArea = document.getElementById('result-area');
  const preview = document.getElementById('preview');
  const paletteBar = document.getElementById('palette-bar');
  const paletteSwatches = document.getElementById('palette-swatches');
  const hiddenCanvas = document.getElementById('hidden-canvas');
  const toast = document.getElementById('toast');
  const newBtn = document.getElementById('new-btn');
  const countBtns = document.querySelectorAll('[data-count]');

  let currentImage = null;
  let colorCount = 5;
  const HISTORY_KEY = 'palette_history';
  let lastClusterData = null;

  // ── Upload ──
  uploadArea.addEventListener('click', () => fileInput.click());
  uploadArea.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });
  uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('dragover'); });
  uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
  uploadArea.addEventListener('drop', e => {
    e.preventDefault(); uploadArea.classList.remove('dragover');
    const f = e.dataTransfer.files[0];
    if (f && isImageFile(f)) loadImage(f);
  });
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadImage(fileInput.files[0]); });

  function isImageFile(f) {
    if (f.type.startsWith('image/')) return true;
    // HEIF/HEIC files may have empty type on some browsers
    return /\.(heif|heic)$/i.test(f.name);
  }

  function loadImage(file) {
    const isHeic = /\.(heif|heic)$/i.test(file.name) || file.type === 'image/heif' || file.type === 'image/heic';

    if (isHeic && typeof heic2any !== 'undefined') {
      // Convert HEIF/HEIC to JPEG first
      heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 })
        .then(blob => {
          const converted = Array.isArray(blob) ? blob[0] : blob;
          displayImage(URL.createObjectURL(converted));
        })
        .catch(() => {
          alert('Could not convert HEIF image. Try a JPG or PNG instead.');
        });
    } else {
      const reader = new FileReader();
      reader.onload = e => displayImage(e.target.result);
      reader.readAsDataURL(file);
    }
  }

  function displayImage(src) {
    const img = new Image();
    img.onload = () => {
      currentImage = img;
      preview.src = img.src;
      uploadArea.hidden = true;
      resultArea.hidden = false;
      extractAndRender();
    };
    img.onerror = () => {
      alert('Could not load this image. Try a different format.');
    };
    img.src = src;
  }

  // ── Color count buttons ──
  countBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      countBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      colorCount = parseInt(btn.dataset.count);
      if (currentImage) extractAndRender();
    });
  });

  newBtn.addEventListener('click', () => {
    currentImage = null;
    uploadArea.hidden = false;
    resultArea.hidden = true;
    fileInput.value = '';
  });

  // ── Extract colors ──
  function extractAndRender() {
    const { colors, assignments, w, h } = extractColorsWithMap(currentImage, colorCount);
    lastClusterData = { assignments, colors, w, h };
    renderPalette(colors);
    renderColorMap(colors);
    saveToHistory(colors);
  }

  function extractColorsWithMap(img, k) {
    const ctx = hiddenCanvas.getContext('2d', { willReadFrequently: true });
    const maxDim = 150;
    const scale = Math.min(maxDim / img.naturalWidth, maxDim / img.naturalHeight, 1);
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    hiddenCanvas.width = w;
    hiddenCanvas.height = h;
    ctx.drawImage(img, 0, 0, w, h);

    const data = ctx.getImageData(0, 0, w, h).data;
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) {
      pixels.push([data[i], data[i+1], data[i+2]]);
    }
    const { colors, assignments } = kMeans(pixels, k);
    return { colors, assignments, w, h };
  }

  // ── K-Means clustering ──
  function kMeans(pixels, k) {
    let centroids = [];
    const step = Math.max(1, Math.floor(pixels.length / k));
    for (let i = 0; i < k; i++) {
      centroids.push([...pixels[Math.min(i * step, pixels.length - 1)]]);
    }

    let assignments = new Array(pixels.length).fill(0);

    for (let iter = 0; iter < 20; iter++) {
      const clusters = Array.from({ length: k }, () => []);

      for (let p = 0; p < pixels.length; p++) {
        const px = pixels[p];
        let minD = Infinity, best = 0;
        for (let c = 0; c < k; c++) {
          const d = dist(px, centroids[c]);
          if (d < minD) { minD = d; best = c; }
        }
        clusters[best].push(px);
        assignments[p] = best;
      }

      // Update centroids
      let moved = false;
      for (let c = 0; c < k; c++) {
        if (clusters[c].length === 0) continue;
        const avg = [0, 0, 0];
        for (const px of clusters[c]) { avg[0] += px[0]; avg[1] += px[1]; avg[2] += px[2]; }
        const n = clusters[c].length;
        const newC = [Math.round(avg[0]/n), Math.round(avg[1]/n), Math.round(avg[2]/n)];
        if (dist(newC, centroids[c]) > 1) moved = true;
        centroids[c] = newC;
      }
      if (!moved) break;
    }

    // Sort by luminance (dark to light) — keep track of index mapping
    const indexed = centroids.map((c, i) => ({ c, i }));
    indexed.sort((a, b) => luminance(a.c) - luminance(b.c));
    const sortMap = new Map();
    indexed.forEach((item, newIdx) => sortMap.set(item.i, newIdx));

    const remappedAssignments = assignments.map(a => sortMap.get(a));
    const sortedColors = indexed.map(item => ({
      r: item.c[0], g: item.c[1], b: item.c[2], hex: rgbToHex(item.c)
    }));

    return { colors: sortedColors, assignments: remappedAssignments };
  }

  function dist(a, b) {
    return (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
  }
  function luminance(c) { return 0.299*c[0] + 0.587*c[1] + 0.114*c[2]; }
  function rgbToHex(c) {
    return '#' + [c[0],c[1],c[2]].map(v => v.toString(16).padStart(2,'0')).join('');
  }

  // ── Render palette ──
  function renderPalette(colors) {
    // Bar
    paletteBar.innerHTML = colors.map(c =>
      `<div class="bar-segment" style="background:${c.hex}" data-hex="${c.hex}" title="${c.hex}">
        <span class="bar-label">${c.hex}</span>
      </div>`
    ).join('');

    // Swatches
    paletteSwatches.innerHTML = colors.map(c =>
      `<div class="swatch" data-hex="${c.hex}" title="Click to copy ${c.hex}">
        <div class="swatch-color" style="background:${c.hex}"></div>
        <div class="swatch-hex">${c.hex}</div>
        <div class="swatch-name">${colorName(c)}</div>
      </div>`
    ).join('');

    // Copy on click
    document.querySelectorAll('[data-hex]').forEach(el => {
      el.addEventListener('click', () => copyHex(el.dataset.hex));
    });

    showExport(colors);
    showSimilarArtworks(colors);
    showDistortions();
    showRecolor();
  }

  // ── Color Map ──
  const colormapSection = document.getElementById('colormap-section');
  const colormapCanvas = document.getElementById('colormap-canvas');
  const colormapChips = document.getElementById('colormap-chips');

  function renderColorMap(colors) {
    if (!currentImage || !lastClusterData) return;
    colormapSection.hidden = false;

    const { assignments, w, h } = lastClusterData;
    // Draw at a larger size for display
    const displayScale = Math.min(640 / currentImage.naturalWidth, 400 / currentImage.naturalHeight, 1);
    const dw = Math.round(currentImage.naturalWidth * displayScale);
    const dh = Math.round(currentImage.naturalHeight * displayScale);
    colormapCanvas.width = dw;
    colormapCanvas.height = dh;

    // Draw the full segmented image (each pixel replaced by its cluster color)
    drawSegmented(null, colors, assignments, w, h, dw, dh);

    // Chips
    colormapChips.innerHTML =
      `<div class="colormap-chip-all active" data-idx="all" title="Show all colors"></div>` +
      colors.map((c, i) =>
        `<div class="colormap-chip" style="background:${c.hex}" data-idx="${i}" title="${c.hex}"></div>`
      ).join('');

    colormapChips.querySelectorAll('[data-idx]').forEach(chip => {
      chip.addEventListener('mouseenter', () => {
        colormapChips.querySelectorAll('[data-idx]').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const idx = chip.dataset.idx;
        if (idx === 'all') {
          drawSegmented(null, colors, assignments, w, h, dw, dh);
        } else {
          drawSegmented(parseInt(idx), colors, assignments, w, h, dw, dh);
        }
      });
      chip.addEventListener('click', () => {
        colormapChips.querySelectorAll('[data-idx]').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const idx = chip.dataset.idx;
        if (idx === 'all') {
          drawSegmented(null, colors, assignments, w, h, dw, dh);
        } else {
          drawSegmented(parseInt(idx), colors, assignments, w, h, dw, dh);
        }
      });
    });
  }

  function drawSegmented(highlightIdx, colors, assignments, srcW, srcH, dw, dh) {
    const ctx = colormapCanvas.getContext('2d');
    // First draw the original image
    ctx.drawImage(currentImage, 0, 0, dw, dh);
    const imgData = ctx.getImageData(0, 0, dw, dh);
    const px = imgData.data;

    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        // Map display pixel to assignment pixel
        const sx = Math.floor(x * srcW / dw);
        const sy = Math.floor(y * srcH / dh);
        const aIdx = sy * srcW + sx;
        const cluster = assignments[aIdx] !== undefined ? assignments[aIdx] : 0;
        const i = (y * dw + x) * 4;

        if (highlightIdx === null) {
          // Show all: tint each pixel with its cluster color
          const c = colors[cluster];
          px[i]   = Math.round(px[i] * 0.4 + c.r * 0.6);
          px[i+1] = Math.round(px[i+1] * 0.4 + c.g * 0.6);
          px[i+2] = Math.round(px[i+2] * 0.4 + c.b * 0.6);
        } else if (cluster === highlightIdx) {
          // Keep original pixels for highlighted color
        } else {
          // Desaturate non-highlighted pixels
          const gray = Math.round(px[i] * 0.299 + px[i+1] * 0.587 + px[i+2] * 0.114);
          px[i] = gray;
          px[i+1] = gray;
          px[i+2] = gray;
          px[i+3] = 120; // semi-transparent
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function copyHex(hex) {
    navigator.clipboard.writeText(hex).then(() => showToast(`Copied ${hex}`));
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    toast.classList.add('show');
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.hidden = true, 300); }, 1500);
  }

  // ── Approximate color name ──
  function colorName(c) {
    const names = [
      { n: 'Black',    r:0,   g:0,   b:0   },
      { n: 'White',    r:255, g:255, b:255 },
      { n: 'Red',      r:220, g:40,  b:40  },
      { n: 'Coral',    r:255, g:127, b:80  },
      { n: 'Orange',   r:240, g:150, b:30  },
      { n: 'Gold',     r:220, g:190, b:50  },
      { n: 'Yellow',   r:240, g:230, b:60  },
      { n: 'Lime',     r:140, g:210, b:60  },
      { n: 'Green',    r:50,  g:160, b:60  },
      { n: 'Teal',     r:50,  g:170, b:160 },
      { n: 'Cyan',     r:60,  g:210, b:220 },
      { n: 'Sky',      r:100, g:180, b:240 },
      { n: 'Blue',     r:50,  g:80,  b:210 },
      { n: 'Indigo',   r:70,  g:50,  b:160 },
      { n: 'Purple',   r:140, g:60,  b:180 },
      { n: 'Pink',     r:230, g:100, b:160 },
      { n: 'Rose',     r:200, g:80,  b:100 },
      { n: 'Brown',    r:140, g:90,  b:50  },
      { n: 'Tan',      r:200, g:170, b:130 },
      { n: 'Beige',    r:230, g:220, b:200 },
      { n: 'Gray',     r:140, g:140, b:140 },
      { n: 'Slate',    r:100, g:110, b:120 },
      { n: 'Navy',     r:30,  g:40,  b:80  },
      { n: 'Maroon',   r:120, g:30,  b:40  },
      { n: 'Olive',    r:120, g:120, b:50  },
      { n: 'Cream',    r:250, g:245, b:230 },
      { n: 'Lavender', r:180, g:160, b:220 },
      { n: 'Mint',     r:150, g:220, b:190 },
      { n: 'Peach',    r:250, g:200, b:170 },
      { n: 'Charcoal', r:55,  g:55,  b:55  },
    ];
    let best = names[0], minD = Infinity;
    for (const n of names) {
      const d = (c.r-n.r)**2 + (c.g-n.g)**2 + (c.b-n.b)**2;
      if (d < minD) { minD = d; best = n; }
    }
    return best.n;
  }

  // ── Similar Artworks ──
  const artworksSection = document.getElementById('artworks-section');
  const artworksGrid = document.getElementById('artworks-grid');

  function hexToRgb(hex) {
    return {
      r: parseInt(hex.slice(1,3), 16),
      g: parseInt(hex.slice(3,5), 16),
      b: parseInt(hex.slice(5,7), 16)
    };
  }

  // Convert RGB to CIELAB for perceptually accurate color matching
  function rgbToLab(r, g, b) {
    // RGB to XYZ
    let rr = r / 255, gg = g / 255, bb = b / 255;
    rr = rr > 0.04045 ? Math.pow((rr + 0.055) / 1.055, 2.4) : rr / 12.92;
    gg = gg > 0.04045 ? Math.pow((gg + 0.055) / 1.055, 2.4) : gg / 12.92;
    bb = bb > 0.04045 ? Math.pow((bb + 0.055) / 1.055, 2.4) : bb / 12.92;
    let x = (rr * 0.4124564 + gg * 0.3575761 + bb * 0.1804375) / 0.95047;
    let y = (rr * 0.2126729 + gg * 0.7151522 + bb * 0.0721750);
    let z = (rr * 0.0193339 + gg * 0.1191920 + bb * 0.9503041) / 1.08883;
    const f = t => t > 0.008856 ? Math.cbrt(t) : (7.787 * t) + 16 / 116;
    return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
  }

  function deltaE(lab1, lab2) {
    // CIE76 delta E
    return Math.sqrt((lab1[0]-lab2[0])**2 + (lab1[1]-lab2[1])**2 + (lab1[2]-lab2[2])**2);
  }

  function paletteDistance(userColors, artColors) {
    const userLab = userColors.map(c => rgbToLab(c.r, c.g, c.b));
    const artLab = artColors.map(hex => {
      const c = hexToRgb(hex);
      return rgbToLab(c.r, c.g, c.b);
    });

    // Hausdorff-style: for each user color find closest art color, and vice versa
    let sum = 0;
    for (const ul of userLab) {
      let minD = Infinity;
      for (const al of artLab) {
        const d = deltaE(ul, al);
        if (d < minD) minD = d;
      }
      sum += minD;
    }
    for (const al of artLab) {
      let minD = Infinity;
      for (const ul of userLab) {
        const d = deltaE(ul, al);
        if (d < minD) minD = d;
      }
      sum += minD;
    }
    // Normalize by number of colors compared
    return sum / (userLab.length + artLab.length);
  }

  function showSimilarArtworks(colors) {
    if (typeof ARTWORKS === 'undefined') return;
    artworksSection.hidden = false;

    const scored = ARTWORKS.map(art => ({
      ...art,
      distance: paletteDistance(colors, art.colors)
    }));
    scored.sort((a, b) => a.distance - b.distance);

    const top = scored.slice(0, 4);
    artworksGrid.innerHTML = top.map(art => {
      const matchPct = Math.max(0, Math.min(100, Math.round(100 - art.distance * 2)));
      // Build a gradient fallback from the artwork's palette
      const grad = art.colors.map((hex, i) => `${hex} ${i * (100/(art.colors.length-1))}%`).join(',');
      return `
        <a class="artwork-card" href="https://www.google.com/search?q=${encodeURIComponent(art.title + ' ' + art.artist)}&tbm=isch" target="_blank" rel="noopener noreferrer" title="View ${art.title}">
          <div class="artwork-thumb-wrap">
            <img class="artwork-thumb" src="${art.img}" alt="${art.title} by ${art.artist}" loading="lazy"
              referrerpolicy="no-referrer"
              onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
            <div class="artwork-fallback" style="display:none;background:linear-gradient(135deg,${grad});">
              <span>${art.title}</span>
            </div>
          </div>
          <div class="artwork-body">
            <div class="artwork-title">${art.title}</div>
            <div class="artwork-artist">${art.artist}</div>
            <div class="artwork-year">${art.year}</div>
            <div class="artwork-palette">
              ${art.colors.map(hex => `<span style="background:${hex}"></span>`).join('')}
            </div>
            <div class="artwork-match">${matchPct}% color match</div>
          </div>
        </a>
      `;
    }).join('');
  }

  // ── Artistic Distortions ──
  const distortionSection = document.getElementById('distortion-section');
  const distortionButtons = document.getElementById('distortion-buttons');
  const distortionResult = document.getElementById('distortion-result');
  const distortionOriginal = document.getElementById('distortion-original');
  const distortionFiltered = document.getElementById('distortion-filtered');
  const distortionSlider = document.getElementById('distortion-slider');
  const distortionCompareWrap = document.getElementById('distortion-compare-wrap');
  const distortionLabel = document.getElementById('distortion-label');
  const distortionDownload = document.getElementById('distortion-download');
  const distortionIntensity = document.getElementById('distortion-intensity');
  
  const pixelSortControls = document.getElementById('pixel-sort-controls');
  const sortBy = document.getElementById('sort-by');
  const sortDirection = document.getElementById('sort-direction');
  const sortThreshold = document.getElementById('sort-threshold');

  let currentDistortionEffect = null;
  let distortionSliderDragging = false;

  function showDistortions() {
    if (!currentImage) return;
    distortionSection.hidden = false;

    distortionButtons.querySelectorAll('.distortion-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        distortionButtons.querySelectorAll('.distortion-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const effect = btn.dataset.effect;
        currentDistortionEffect = effect;
        
        // Show/hide pixel sort controls
        if (effect === 'pixel-sort') {
          pixelSortControls.hidden = false;
        } else {
          pixelSortControls.hidden = true;
        }
        
        applyDistortion(effect);
      });
    });

    if (distortionIntensity) {
      distortionIntensity.addEventListener('input', () => {
        if (currentDistortionEffect) {
          applyDistortion(currentDistortionEffect);
        }
      });
    }
    
    // Pixel sort control listeners
    if (sortBy) {
      sortBy.addEventListener('change', () => {
        if (currentDistortionEffect === 'pixel-sort') {
          applyDistortion('pixel-sort');
        }
      });
    }
    
    if (sortDirection) {
      sortDirection.addEventListener('change', () => {
        if (currentDistortionEffect === 'pixel-sort') {
          applyDistortion('pixel-sort');
        }
      });
    }
    
    if (sortThreshold) {
      sortThreshold.addEventListener('input', () => {
        if (currentDistortionEffect === 'pixel-sort') {
          applyDistortion('pixel-sort');
        }
      });
    }
  }

  function applyDistortion(effect) {
    if (!currentImage) return;
    distortionResult.hidden = false;

    const effectNames = {
      impressionist: 'Impressionist Brush Strokes',
      ink: 'Ink Diffusion',
      geometric: 'Geometric Abstraction',
      textile: 'Textile & Craft',
      vangogh: 'Van Gogh Swirls',
      pointillism: 'Pointillism Dots',
      cubist: 'Cubist Fragmentation',
      watercolor: 'Watercolor Wash',
      pollock: 'Pollock Drip Painting',
      rothko: 'Rothko Color Fields',
      dali: 'Dalí Melting',
      basquiat: 'Basquiat Graffiti',
      miro: 'Miró Abstract',
      glitch: 'Digital Glitch',
      mosaic: 'Mosaic Tiles',
      sketch: 'Pencil Sketch',
      'pixel-sort': 'Pixel Sorting'
    };
    distortionLabel.textContent = effectNames[effect] || 'Distorted';

    // Reduce size for better performance
    const maxDim = 400;
    const scale = Math.min(maxDim / currentImage.naturalWidth, maxDim / currentImage.naturalHeight, 1);
    const dw = Math.round(currentImage.naturalWidth * scale);
    const dh = Math.round(currentImage.naturalHeight * scale);

    // Draw original
    distortionOriginal.width = dw;
    distortionOriginal.height = dh;
    const ctxOrig = distortionOriginal.getContext('2d');
    ctxOrig.drawImage(currentImage, 0, 0, dw, dh);

    // Draw distorted
    distortionFiltered.width = dw;
    distortionFiltered.height = dh;
    const ctxFilt = distortionFiltered.getContext('2d');
    ctxFilt.drawImage(currentImage, 0, 0, dw, dh);

    const intensity = parseInt(distortionIntensity.value);

    // Use setTimeout to prevent blocking
    setTimeout(() => {
      switch(effect) {
        case 'impressionist':
          applyImpressionistBrushStrokes(ctxFilt, dw, dh, intensity);
          break;
        case 'ink':
          applyInkDiffusion(ctxFilt, dw, dh, intensity);
          break;
        case 'geometric':
          applyGeometricAbstraction(ctxFilt, dw, dh, intensity);
          break;
        case 'textile':
          applyTextileCraft(ctxFilt, dw, dh, intensity);
          break;
        case 'vangogh':
          applyVanGoghSwirls(ctxFilt, dw, dh, intensity);
          break;
        case 'pointillism':
          applyPointillism(ctxFilt, dw, dh, intensity);
          break;
        case 'cubist':
          applyCubistFragmentation(ctxFilt, dw, dh, intensity);
          break;
        case 'watercolor':
          applyWatercolor(ctxFilt, dw, dh, intensity);
          break;
        case 'pollock':
          applyPollockDrip(ctxFilt, dw, dh, intensity);
          break;
        case 'rothko':
          applyRothko(ctxFilt, dw, dh, intensity);
          break;
        case 'dali':
          applyDali(ctxFilt, dw, dh, intensity);
          break;
        case 'basquiat':
          applyBasquiat(ctxFilt, dw, dh, intensity);
          break;
        case 'miro':
          applyMiro(ctxFilt, dw, dh, intensity);
          break;
        case 'glitch':
          applyGlitch(ctxFilt, dw, dh, intensity);
          break;
        case 'mosaic':
          applyMosaic(ctxFilt, dw, dh, intensity);
          break;
        case 'sketch':
          applySketch(ctxFilt, dw, dh, intensity);
          break;
        case 'pixel-sort':
          applyPixelSort(ctxFilt, dw, dh, intensity);
          break;
      }
    }, 10);

    // Reset slider to 50%
    updateDistortionSlider(0.5);
  }

  function applyImpressionistBrushStrokes(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    const output = ctx.createImageData(w, h);
    
    // Fill with white background
    for (let i = 0; i < output.data.length; i += 4) {
      output.data[i] = 245;
      output.data[i+1] = 243;
      output.data[i+2] = 240;
      output.data[i+3] = 255;
    }

    const brushSize = Math.max(3, 15 - intensity);
    const strokeLength = Math.max(8, 25 - intensity * 2);
    const numStrokes = Math.min(3000, Math.floor((w * h) / (brushSize * brushSize) * (intensity / 8)));

    for (let i = 0; i < numStrokes; i++) {
      const x = Math.floor(Math.random() * w);
      const y = Math.floor(Math.random() * h);
      const idx = (y * w + x) * 4;
      
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const angle = Math.random() * Math.PI * 2;
      
      ctx.putImageData(output, 0, 0);
      ctx.globalAlpha = 0.6 + Math.random() * 0.3;
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.lineWidth = brushSize + Math.random() * 2;
      ctx.lineCap = 'round';
      
      ctx.beginPath();
      const startX = x + Math.cos(angle) * strokeLength / 2;
      const startY = y + Math.sin(angle) * strokeLength / 2;
      const endX = x - Math.cos(angle) * strokeLength / 2;
      const endY = y - Math.sin(angle) * strokeLength / 2;
      
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      
      const newData = ctx.getImageData(0, 0, w, h);
      output.data.set(newData.data);
    }

    ctx.putImageData(output, 0, 0);
  }

  function applyInkDiffusion(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Reduce passes for performance
    const passes = Math.min(5, intensity);
    
    for (let pass = 0; pass < passes; pass++) {
      const tempData = new Uint8ClampedArray(pixels);
      
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = (y * w + x) * 4;
          
          const neighbors = [
            [(y-1) * w + x, 0.15],
            [(y+1) * w + x, 0.15],
            [y * w + (x-1), 0.15],
            [y * w + (x+1), 0.15],
            [(y-1) * w + (x-1), 0.1],
            [(y-1) * w + (x+1), 0.1],
            [(y+1) * w + (x-1), 0.1],
            [(y+1) * w + (x+1), 0.1]
          ];
          
          let r = pixels[idx] * 0.2;
          let g = pixels[idx + 1] * 0.2;
          let b = pixels[idx + 2] * 0.2;
          
          for (const [nIdx, weight] of neighbors) {
            const pIdx = nIdx * 4;
            r += pixels[pIdx] * weight;
            g += pixels[pIdx + 1] * weight;
            b += pixels[pIdx + 2] * weight;
          }
          
          tempData[idx] = r;
          tempData[idx + 1] = g;
          tempData[idx + 2] = b;
        }
      }
      
      pixels.set(tempData);
    }
    
    // Add organic variation
    for (let i = 0; i < pixels.length; i += 4) {
      const variation = (Math.random() - 0.5) * 10;
      pixels[i] = Math.max(0, Math.min(255, pixels[i] + variation));
      pixels[i+1] = Math.max(0, Math.min(255, pixels[i+1] + variation));
      pixels[i+2] = Math.max(0, Math.min(255, pixels[i+2] + variation));
    }
    
    ctx.putImageData(imgData, 0, 0);
  }

  function applyGeometricAbstraction(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Clear canvas
    ctx.fillStyle = '#f5f3f0';
    ctx.fillRect(0, 0, w, h);
    
    const numShapes = Math.floor(50 + intensity * 30);
    const minSize = Math.max(10, 60 - intensity * 5);
    const maxSize = Math.max(30, 120 - intensity * 8);
    
    for (let i = 0; i < numShapes; i++) {
      const x = Math.floor(Math.random() * w);
      const y = Math.floor(Math.random() * h);
      const idx = (y * w + x) * 4;
      
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      
      const size = minSize + Math.random() * (maxSize - minSize);
      const shapeType = Math.floor(Math.random() * 3);
      
      ctx.globalAlpha = 0.7 + Math.random() * 0.3;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      
      if (shapeType === 0) {
        // Triangle
        ctx.beginPath();
        ctx.moveTo(x, y - size/2);
        ctx.lineTo(x - size/2, y + size/2);
        ctx.lineTo(x + size/2, y + size/2);
        ctx.closePath();
        ctx.fill();
      } else if (shapeType === 1) {
        // Circle
        ctx.beginPath();
        ctx.arc(x, y, size/2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Rectangle
        const angle = Math.random() * Math.PI;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.fillRect(-size/2, -size/2, size, size);
        ctx.restore();
      }
    }
    
    ctx.globalAlpha = 1;
  }

  function applyTextileCraft(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Clear with fabric background
    ctx.fillStyle = '#f8f6f0';
    ctx.fillRect(0, 0, w, h);
    
    const stitchSize = Math.max(4, 12 - intensity);
    const stitchSpacing = stitchSize + 2;
    
    // Create embroidery/cross-stitch effect
    for (let y = 0; y < h; y += stitchSpacing) {
      for (let x = 0; x < w; x += stitchSpacing) {
        const idx = (Math.min(y, h-1) * w + Math.min(x, w-1)) * 4;
        
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        
        // Draw X stitch
        ctx.beginPath();
        ctx.moveTo(x - stitchSize/2, y - stitchSize/2);
        ctx.lineTo(x + stitchSize/2, y + stitchSize/2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(x + stitchSize/2, y - stitchSize/2);
        ctx.lineTo(x - stitchSize/2, y + stitchSize/2);
        ctx.stroke();
      }
    }
    
    // Add fabric texture
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < w * h / 100; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.5 ? '#000' : '#fff';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function applyVanGoghSwirls(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    const output = ctx.createImageData(w, h);
    
    // Fill with background
    for (let i = 0; i < output.data.length; i += 4) {
      output.data[i] = 240;
      output.data[i+1] = 235;
      output.data[i+2] = 220;
      output.data[i+3] = 255;
    }

    const brushSize = Math.max(2, 8 - intensity * 0.5);
    const strokeLength = Math.max(15, 40 - intensity * 2);
    const numStrokes = Math.min(2500, Math.floor((w * h) / (brushSize * brushSize) * (intensity / 5)));

    for (let i = 0; i < numStrokes; i++) {
      const x = Math.floor(Math.random() * w);
      const y = Math.floor(Math.random() * h);
      const idx = (y * w + x) * 4;
      
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const baseAngle = Math.atan2(y - h/2, x - w/2);
      const swirl = Math.sin(Math.sqrt((x-w/2)**2 + (y-h/2)**2) / 20) * 0.5;
      const angle = baseAngle + swirl;
      
      ctx.putImageData(output, 0, 0);
      ctx.globalAlpha = 0.7 + Math.random() * 0.3;
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.lineWidth = brushSize + Math.random() * 2;
      ctx.lineCap = 'round';
      
      ctx.beginPath();
      let currentX = x;
      let currentY = y;
      ctx.moveTo(currentX, currentY);
      
      for (let j = 0; j < strokeLength; j += 3) {
        const localAngle = angle + Math.sin(j / 5) * 0.3;
        currentX += Math.cos(localAngle) * 3;
        currentY += Math.sin(localAngle) * 3;
        ctx.lineTo(currentX, currentY);
      }
      ctx.stroke();
      
      const newData = ctx.getImageData(0, 0, w, h);
      output.data.set(newData.data);
    }

    ctx.putImageData(output, 0, 0);
  }

  function applyPointillism(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Clear with light background
    ctx.fillStyle = '#faf8f5';
    ctx.fillRect(0, 0, w, h);
    
    const dotSize = Math.max(2, 8 - intensity * 0.5);
    const spacing = Math.max(3, 10 - intensity);
    
    for (let y = 0; y < h; y += spacing) {
      for (let x = 0; x < w; x += spacing) {
        const offsetX = x + (Math.random() - 0.5) * spacing * 0.5;
        const offsetY = y + (Math.random() - 0.5) * spacing * 0.5;
        
        const idx = (Math.min(Math.floor(y), h-1) * w + Math.min(Math.floor(x), w-1)) * 4;
        
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(offsetX, offsetY, dotSize/2 + Math.random(), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function applyCubistFragmentation(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    ctx.fillStyle = '#f0ede8';
    ctx.fillRect(0, 0, w, h);
    
    const numFragments = Math.floor(20 + intensity * 15);
    
    for (let i = 0; i < numFragments; i++) {
      const numPoints = 3 + Math.floor(Math.random() * 3);
      const points = [];
      
      const centerX = Math.random() * w;
      const centerY = Math.random() * h;
      const size = 30 + Math.random() * (100 - intensity * 5);
      
      for (let j = 0; j < numPoints; j++) {
        const angle = (j / numPoints) * Math.PI * 2 + Math.random() * 0.5;
        const radius = size * (0.5 + Math.random() * 0.5);
        points.push({
          x: centerX + Math.cos(angle) * radius,
          y: centerY + Math.sin(angle) * radius
        });
      }
      
      // Sample color from center
      const sampleX = Math.floor(Math.max(0, Math.min(w-1, centerX)));
      const sampleY = Math.floor(Math.max(0, Math.min(h-1, centerY)));
      const idx = (sampleY * w + sampleX) * 4;
      
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      
      // Draw fragment
      ctx.globalAlpha = 0.7 + Math.random() * 0.3;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.strokeStyle = `rgba(0,0,0,0.3)`;
      ctx.lineWidth = 1 + Math.random() * 2;
      
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let j = 1; j < points.length; j++) {
        ctx.lineTo(points[j].x, points[j].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    
    ctx.globalAlpha = 1;
  }

  function applyWatercolor(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Reduce passes for performance
    const passes = Math.min(3, Math.floor(1 + intensity * 0.3));
    
    for (let pass = 0; pass < passes; pass++) {
      const tempData = new Uint8ClampedArray(pixels);
      
      for (let y = 2; y < h - 2; y++) {
        for (let x = 2; x < w - 2; x++) {
          const idx = (y * w + x) * 4;
          
          let r = 0, g = 0, b = 0, count = 0;
          
          // Simplified blur
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              const weight = Math.exp(-(dx*dx + dy*dy) / 4);
              const nIdx = ((y + dy) * w + (x + dx)) * 4;
              r += pixels[nIdx] * weight;
              g += pixels[nIdx + 1] * weight;
              b += pixels[nIdx + 2] * weight;
              count += weight;
            }
          }
          
          tempData[idx] = r / count;
          tempData[idx + 1] = g / count;
          tempData[idx + 2] = b / count;
        }
      }
      
      pixels.set(tempData);
    }
    
    // Add watercolor texture
    for (let i = 0; i < pixels.length; i += 4) {
      const noise = (Math.random() - 0.5) * 15;
      pixels[i] = Math.max(0, Math.min(255, pixels[i] + noise));
      pixels[i+1] = Math.max(0, Math.min(255, pixels[i+1] + noise));
      pixels[i+2] = Math.max(0, Math.min(255, pixels[i+2] + noise));
    }
    
    // Lighten overall
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = pixels[i] + (255 - pixels[i]) * 0.2;
      pixels[i+1] = pixels[i+1] + (255 - pixels[i+1]) * 0.2;
      pixels[i+2] = pixels[i+2] + (255 - pixels[i+2]) * 0.2;
    }
    
    ctx.putImageData(imgData, 0, 0);
  }

  function applyPollockDrip(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Keep original as base
    ctx.putImageData(imgData, 0, 0);
    
    const numDrips = Math.min(200, Math.floor(30 + intensity * 15));
    
    for (let i = 0; i < numDrips; i++) {
      const startX = Math.random() * w;
      const startY = Math.random() * h;
      
      const idx = (Math.floor(startY) * w + Math.floor(startX)) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      
      ctx.globalAlpha = 0.4 + Math.random() * 0.4;
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.lineCap = 'round';
      
      // Create drip path
      ctx.beginPath();
      let x = startX;
      let y = startY;
      ctx.moveTo(x, y);
      
      const dripLength = 20 + Math.random() * 60;
      const segments = Math.floor(dripLength / 8);
      
      for (let j = 0; j < segments; j++) {
        x += (Math.random() - 0.5) * 15;
        y += (Math.random() - 0.5) * 15;
        ctx.lineTo(x, y);
        
        // Random splatters (reduced frequency)
        if (Math.random() > 0.85) {
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x, y, Math.random() * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x, y);
        }
      }
      
      ctx.stroke();
    }
    
    ctx.globalAlpha = 1;
  }

  function applyRothko(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Sample dominant colors from different regions
    const numFields = Math.min(5, 2 + Math.floor(intensity / 3));
    const fieldHeight = h / numFields;
    
    ctx.fillStyle = '#f5f3f0';
    ctx.fillRect(0, 0, w, h);
    
    for (let i = 0; i < numFields; i++) {
      const sampleY = Math.floor(i * fieldHeight + fieldHeight / 2);
      const sampleX = Math.floor(w / 2);
      const idx = (sampleY * w + sampleX) * 4;
      
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      
      // Create soft-edged color field
      const fieldY = i * fieldHeight;
      const margin = 10 + intensity * 2;
      
      // Draw main field
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(margin, fieldY + margin, w - margin * 2, fieldHeight - margin * 2);
      
      // Add soft edges with gradient
      const gradient = ctx.createLinearGradient(0, fieldY, 0, fieldY + fieldHeight);
      gradient.addColorStop(0, `rgba(${r},${g},${b},0)`);
      gradient.addColorStop(0.2, `rgba(${r},${g},${b},0.8)`);
      gradient.addColorStop(0.8, `rgba(${r},${g},${b},0.8)`);
      gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, fieldY, w, fieldHeight);
      
      // Add texture
      ctx.globalAlpha = 0.1;
      for (let j = 0; j < (w * fieldHeight) / 200; j++) {
        const x = Math.random() * w;
        const y = fieldY + Math.random() * fieldHeight;
        ctx.fillStyle = Math.random() > 0.5 ? '#000' : '#fff';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  function applyDali(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    const output = ctx.createImageData(w, h);
    
    // Create melting/warping effect
    const warpStrength = intensity * 2;
    
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Calculate warp based on position
        const warpX = Math.sin(y / 20 + x / 30) * warpStrength;
        const warpY = Math.sin(x / 15) * warpStrength + (y / h) * intensity * 3;
        
        const sourceX = Math.floor(Math.max(0, Math.min(w - 1, x + warpX)));
        const sourceY = Math.floor(Math.max(0, Math.min(h - 1, y - warpY)));
        
        const sourceIdx = (sourceY * w + sourceX) * 4;
        const targetIdx = (y * w + x) * 4;
        
        output.data[targetIdx] = pixels[sourceIdx];
        output.data[targetIdx + 1] = pixels[sourceIdx + 1];
        output.data[targetIdx + 2] = pixels[sourceIdx + 2];
        output.data[targetIdx + 3] = 255;
      }
    }
    
    ctx.putImageData(output, 0, 0);
    
    // Add dreamlike haze
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = '#f0e8d0';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  function applyBasquiat(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Keep original as base
    ctx.putImageData(imgData, 0, 0);
    
    const numMarks = Math.floor(20 + intensity * 10);
    
    for (let i = 0; i < numMarks; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const idx = (Math.floor(y) * w + Math.floor(x)) * 4;
      
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      
      ctx.globalAlpha = 0.6 + Math.random() * 0.4;
      
      const markType = Math.floor(Math.random() * 4);
      
      if (markType === 0) {
        // Scribbles
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 2 + Math.random() * 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let j = 0; j < 5 + Math.random() * 10; j++) {
          ctx.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40);
        }
        ctx.stroke();
      } else if (markType === 1) {
        // Text-like marks
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 2;
        ctx.font = `${10 + Math.random() * 20}px Arial`;
        ctx.strokeText('###', x, y);
      } else if (markType === 2) {
        // Crown symbol
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        const size = 15 + Math.random() * 15;
        ctx.moveTo(x - size, y);
        ctx.lineTo(x - size/2, y - size);
        ctx.lineTo(x, y);
        ctx.lineTo(x + size/2, y - size);
        ctx.lineTo(x + size, y);
        ctx.stroke();
      } else {
        // Bold strokes
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 5 + Math.random() * 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const angle = Math.random() * Math.PI * 2;
        const length = 20 + Math.random() * 30;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        ctx.stroke();
      }
    }
    
    ctx.globalAlpha = 1;
  }

  function applyMiro(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Light background
    ctx.fillStyle = '#faf8f0';
    ctx.fillRect(0, 0, w, h);
    
    const numShapes = Math.floor(10 + intensity * 5);
    
    for (let i = 0; i < numShapes; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const idx = (Math.floor(y) * w + Math.floor(x)) * 4;
      
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      
      ctx.globalAlpha = 0.7 + Math.random() * 0.3;
      
      const shapeType = Math.floor(Math.random() * 5);
      const size = 20 + Math.random() * 60;
      
      if (shapeType === 0) {
        // Organic blob
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        const points = 6 + Math.floor(Math.random() * 4);
        for (let j = 0; j < points; j++) {
          const angle = (j / points) * Math.PI * 2;
          const radius = size * (0.7 + Math.random() * 0.6);
          const px = x + Math.cos(angle) * radius;
          const py = y + Math.sin(angle) * radius;
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (shapeType === 1) {
        // Star
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        for (let j = 0; j < 5; j++) {
          const angle = (j / 5) * Math.PI * 2 - Math.PI / 2;
          const px = x + Math.cos(angle) * size;
          const py = y + Math.sin(angle) * size;
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
          
          const innerAngle = angle + Math.PI / 5;
          const ipx = x + Math.cos(innerAngle) * size * 0.4;
          const ipy = y + Math.sin(innerAngle) * size * 0.4;
          ctx.lineTo(ipx, ipy);
        }
        ctx.closePath();
        ctx.fill();
      } else if (shapeType === 2) {
        // Curved line
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 3 + Math.random() * 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(
          x + (Math.random() - 0.5) * size * 2,
          y + (Math.random() - 0.5) * size * 2,
          x + (Math.random() - 0.5) * size * 2,
          y + (Math.random() - 0.5) * size * 2,
          x + (Math.random() - 0.5) * size * 2,
          y + (Math.random() - 0.5) * size * 2
        );
        ctx.stroke();
      } else if (shapeType === 3) {
        // Eye shape
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.ellipse(x, y, size, size * 0.6, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(x, y, size * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Circle with outline
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    
    ctx.globalAlpha = 1;
  }

  function applyGlitch(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // RGB channel shift
    const shiftAmount = Math.floor(intensity * 3);
    const output = ctx.createImageData(w, h);
    
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        
        // Red channel - shift right
        const rIdx = (y * w + Math.min(w - 1, x + shiftAmount)) * 4;
        output.data[idx] = pixels[rIdx];
        
        // Green channel - no shift
        output.data[idx + 1] = pixels[idx + 1];
        
        // Blue channel - shift left
        const bIdx = (y * w + Math.max(0, x - shiftAmount)) * 4;
        output.data[idx + 2] = pixels[bIdx + 2];
        
        output.data[idx + 3] = 255;
      }
    }
    
    ctx.putImageData(output, 0, 0);
    
    // Add scan lines
    ctx.globalAlpha = 0.1;
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, y, w, 1);
    }
    ctx.globalAlpha = 1;
    
    // Add random glitch blocks
    const numGlitches = Math.floor(intensity * 3);
    for (let i = 0; i < numGlitches; i++) {
      const gx = Math.floor(Math.random() * w);
      const gy = Math.floor(Math.random() * h);
      const gw = Math.floor(20 + Math.random() * 100);
      const gh = Math.floor(5 + Math.random() * 20);
      
      const sourceData = ctx.getImageData(gx, gy, Math.min(gw, w - gx), Math.min(gh, h - gy));
      const offsetX = (Math.random() - 0.5) * 20;
      ctx.putImageData(sourceData, gx + offsetX, gy);
    }
  }

  function applyMosaic(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    const tileSize = Math.max(5, 20 - intensity);
    const gap = Math.max(1, 3 - intensity * 0.2);
    
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, w, h);
    
    for (let y = 0; y < h; y += tileSize + gap) {
      for (let x = 0; x < w; x += tileSize + gap) {
        const idx = (Math.min(y, h-1) * w + Math.min(x, w-1)) * 4;
        
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        
        // Slight variation in tile size
        const variation = (Math.random() - 0.5) * 2;
        const actualSize = tileSize + variation;
        
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(
          x + (Math.random() - 0.5) * gap,
          y + (Math.random() - 0.5) * gap,
          actualSize,
          actualSize
        );
      }
    }
  }

  function applySketch(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    // Convert to grayscale and detect edges
    const gray = new Uint8ClampedArray(w * h);
    for (let i = 0; i < pixels.length; i += 4) {
      const idx = i / 4;
      gray[idx] = pixels[i] * 0.299 + pixels[i+1] * 0.587 + pixels[i+2] * 0.114;
    }
    
    // Clear with paper texture
    ctx.fillStyle = '#fafaf8';
    ctx.fillRect(0, 0, w, h);
    
    // Add paper texture
    for (let i = 0; i < w * h / 50; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.02})`;
      ctx.fillRect(x, y, 1, 1);
    }
    
    // Draw sketch lines
    const lineSpacing = Math.max(2, 6 - intensity * 0.4);
    
    for (let y = 0; y < h; y += lineSpacing) {
      for (let x = 0; x < w; x += lineSpacing) {
        const idx = y * w + x;
        const brightness = gray[idx];
        
        // Darker areas get more lines
        const darkness = 255 - brightness;
        const lineLength = (darkness / 255) * (3 + intensity * 0.5);
        
        if (lineLength > 0.5) {
          const angle = Math.random() * Math.PI;
          
          ctx.strokeStyle = `rgba(0,0,0,${0.3 + (darkness / 255) * 0.5})`;
          ctx.lineWidth = 0.5 + Math.random() * 0.5;
          ctx.lineCap = 'round';
          
          ctx.beginPath();
          ctx.moveTo(x - Math.cos(angle) * lineLength, y - Math.sin(angle) * lineLength);
          ctx.lineTo(x + Math.cos(angle) * lineLength, y + Math.sin(angle) * lineLength);
          ctx.stroke();
        }
      }
    }
  }

  function applyPixelSort(ctx, w, h, intensity) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const pixels = imgData.data;
    
    const sortByValue = sortBy ? sortBy.value : 'brightness';
    const direction = sortDirection ? sortDirection.value : 'horizontal';
    const threshold = sortThreshold ? parseInt(sortThreshold.value) : 128;
    
    // Helper function to get sort value
    function getSortValue(r, g, b) {
      if (sortByValue === 'brightness') {
        return r * 0.299 + g * 0.587 + b * 0.114;
      } else if (sortByValue === 'hue') {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max === min) return 0;
        let h = 0;
        if (max === r) h = ((g - b) / (max - min)) % 6;
        else if (max === g) h = ((b - r) / (max - min)) + 2;
        else h = ((r - g) / (max - min)) + 4;
        return (h * 60 + 360) % 360;
      } else if (sortByValue === 'saturation') {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max === 0) return 0;
        return ((max - min) / max) * 100;
      }
      return 0;
    }
    
    // Sort pixels based on direction
    if (direction === 'horizontal') {
      for (let y = 0; y < h; y++) {
        const row = [];
        let sortStart = -1;
        
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          const brightness = r * 0.299 + g * 0.587 + b * 0.114;
          
          row.push({ r, g, b, x, sortValue: getSortValue(r, g, b) });
          
          // Check if we should sort this segment
          if (brightness > threshold) {
            if (sortStart === -1) sortStart = x;
          } else {
            if (sortStart !== -1) {
              // Sort the segment
              const segment = row.slice(sortStart, x);
              segment.sort((a, b) => a.sortValue - b.sortValue);
              for (let i = 0; i < segment.length; i++) {
                row[sortStart + i] = segment[i];
              }
              sortStart = -1;
            }
          }
        }
        
        // Sort remaining segment
        if (sortStart !== -1) {
          const segment = row.slice(sortStart);
          segment.sort((a, b) => a.sortValue - b.sortValue);
          for (let i = 0; i < segment.length; i++) {
            row[sortStart + i] = segment[i];
          }
        }
        
        // Write back to image
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          pixels[idx] = row[x].r;
          pixels[idx + 1] = row[x].g;
          pixels[idx + 2] = row[x].b;
        }
      }
    } else if (direction === 'vertical') {
      for (let x = 0; x < w; x++) {
        const col = [];
        let sortStart = -1;
        
        for (let y = 0; y < h; y++) {
          const idx = (y * w + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          const brightness = r * 0.299 + g * 0.587 + b * 0.114;
          
          col.push({ r, g, b, y, sortValue: getSortValue(r, g, b) });
          
          if (brightness > threshold) {
            if (sortStart === -1) sortStart = y;
          } else {
            if (sortStart !== -1) {
              const segment = col.slice(sortStart, y);
              segment.sort((a, b) => a.sortValue - b.sortValue);
              for (let i = 0; i < segment.length; i++) {
                col[sortStart + i] = segment[i];
              }
              sortStart = -1;
            }
          }
        }
        
        if (sortStart !== -1) {
          const segment = col.slice(sortStart);
          segment.sort((a, b) => a.sortValue - b.sortValue);
          for (let i = 0; i < segment.length; i++) {
            col[sortStart + i] = segment[i];
          }
        }
        
        for (let y = 0; y < h; y++) {
          const idx = (y * w + x) * 4;
          pixels[idx] = col[y].r;
          pixels[idx + 1] = col[y].g;
          pixels[idx + 2] = col[y].b;
        }
      }
    } else if (direction === 'diagonal') {
      // Diagonal sorting (top-left to bottom-right)
      const diagonals = [];
      
      // Collect diagonals
      for (let startY = 0; startY < h; startY++) {
        const diag = [];
        let x = 0, y = startY;
        while (y < h && x < w) {
          const idx = (y * w + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          diag.push({ r, g, b, x, y, sortValue: getSortValue(r, g, b) });
          x++;
          y++;
        }
        diagonals.push(diag);
      }
      
      for (let startX = 1; startX < w; startX++) {
        const diag = [];
        let x = startX, y = 0;
        while (y < h && x < w) {
          const idx = (y * w + x) * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];
          diag.push({ r, g, b, x, y, sortValue: getSortValue(r, g, b) });
          x++;
          y++;
        }
        diagonals.push(diag);
      }
      
      // Sort each diagonal
      for (const diag of diagonals) {
        let sortStart = -1;
        
        for (let i = 0; i < diag.length; i++) {
          const brightness = diag[i].r * 0.299 + diag[i].g * 0.587 + diag[i].b * 0.114;
          
          if (brightness > threshold) {
            if (sortStart === -1) sortStart = i;
          } else {
            if (sortStart !== -1) {
              const segment = diag.slice(sortStart, i);
              segment.sort((a, b) => a.sortValue - b.sortValue);
              for (let j = 0; j < segment.length; j++) {
                diag[sortStart + j] = segment[j];
              }
              sortStart = -1;
            }
          }
        }
        
        if (sortStart !== -1) {
          const segment = diag.slice(sortStart);
          segment.sort((a, b) => a.sortValue - b.sortValue);
          for (let j = 0; j < segment.length; j++) {
            diag[sortStart + j] = segment[j];
          }
        }
        
        // Write back
        for (const pixel of diag) {
          const idx = (pixel.y * w + pixel.x) * 4;
          pixels[idx] = pixel.r;
          pixels[idx + 1] = pixel.g;
          pixels[idx + 2] = pixel.b;
        }
      }
    }
    
    ctx.putImageData(imgData, 0, 0);
  }

  // Distortion slider controls
  function updateDistortionSlider(pct) {
    pct = Math.max(0, Math.min(1, pct));
    distortionSlider.style.left = (pct * 100) + '%';
    distortionFiltered.style.clipPath = `inset(0 ${(1 - pct) * 100}% 0 0)`;
  }

  function getDistortionSliderPct(e) {
    const rect = distortionCompareWrap.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX);
    return (cx - rect.left) / rect.width;
  }

  if (distortionCompareWrap) {
    distortionCompareWrap.addEventListener('mousedown', (e) => { 
      distortionSliderDragging = true; 
      updateDistortionSlider(getDistortionSliderPct(e)); 
    });
    distortionCompareWrap.addEventListener('touchstart', (e) => { 
      distortionSliderDragging = true; 
      updateDistortionSlider(getDistortionSliderPct(e)); 
    }, { passive: true });
    window.addEventListener('mousemove', (e) => { 
      if (distortionSliderDragging) updateDistortionSlider(getDistortionSliderPct(e)); 
    });
    window.addEventListener('touchmove', (e) => { 
      if (distortionSliderDragging) updateDistortionSlider(getDistortionSliderPct(e)); 
    }, { passive: true });
    window.addEventListener('mouseup', () => distortionSliderDragging = false);
    window.addEventListener('touchend', () => distortionSliderDragging = false);
  }

  // Download distorted image
  if (distortionDownload) {
    distortionDownload.addEventListener('click', () => {
      distortionFiltered.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `paletto-${currentDistortionEffect || 'distorted'}.png`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Distorted image downloaded');
      });
    });
  }

  // ── Recolor with Art Movements ──
  const recolorSection = document.getElementById('recolor-section');
  const recolorMovements = document.getElementById('recolor-movements');
  const recolorResult = document.getElementById('recolor-result');
  const recolorOriginal = document.getElementById('recolor-original');
  const recolorFiltered = document.getElementById('recolor-filtered');
  const recolorSlider = document.getElementById('recolor-slider');
  const recolorCompareWrap = document.getElementById('recolor-compare-wrap');
  const recolorLabel = document.getElementById('recolor-label');
  const recolorDownload = document.getElementById('recolor-download');

  function showRecolor() {
    if (!currentImage || typeof MOVEMENTS === 'undefined') return;
    recolorSection.hidden = false;

    recolorMovements.innerHTML = MOVEMENTS.map(m =>
      `<button class="recolor-movement-btn" data-movement="${m.movement}">${m.movement}</button>`
    ).join('');

    recolorMovements.querySelectorAll('.recolor-movement-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        recolorMovements.querySelectorAll('.recolor-movement-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const m = MOVEMENTS.find(mv => mv.movement === btn.dataset.movement);
        if (m) applyRecolor(m);
      });
    });
  }

  function applyRecolor(movement) {
    if (!currentImage || !lastClusterData) return;
    recolorResult.hidden = false;
    recolorLabel.textContent = movement.movement;

    // Pick the first palette from this movement
    const targetHexes = movement.palettes[0].colors;
    const targetColors = targetHexes.map(hex => ({
      r: parseInt(hex.slice(1,3),16),
      g: parseInt(hex.slice(3,5),16),
      b: parseInt(hex.slice(5,7),16)
    }));

    const displayScale = Math.min(560 / currentImage.naturalWidth, 380 / currentImage.naturalHeight, 1);
    const dw = Math.round(currentImage.naturalWidth * displayScale);
    const dh = Math.round(currentImage.naturalHeight * displayScale);

    // Draw original
    recolorOriginal.width = dw;
    recolorOriginal.height = dh;
    const ctxOrig = recolorOriginal.getContext('2d');
    ctxOrig.drawImage(currentImage, 0, 0, dw, dh);

    // Draw recolored
    recolorFiltered.width = dw;
    recolorFiltered.height = dh;
    const ctxFilt = recolorFiltered.getContext('2d');
    ctxFilt.drawImage(currentImage, 0, 0, dw, dh);

    const { assignments, colors: srcColors, w: srcW, h: srcH } = lastClusterData;

    // Build color mapping: each source cluster -> nearest target color
    const colorMap = srcColors.map(sc => {
      let bestDist = Infinity, bestTarget = targetColors[0];
      for (const tc of targetColors) {
        const d = (sc.r-tc.r)**2 + (sc.g-tc.g)**2 + (sc.b-tc.b)**2;
        if (d < bestDist) { bestDist = d; bestTarget = tc; }
      }
      return bestTarget;
    });

    const imgData = ctxFilt.getImageData(0, 0, dw, dh);
    const px = imgData.data;

    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const sx = Math.floor(x * srcW / dw);
        const sy = Math.floor(y * srcH / dh);
        const aIdx = sy * srcW + sx;
        const cluster = assignments[aIdx] !== undefined ? assignments[aIdx] : 0;
        const target = colorMap[cluster];
        const i = (y * dw + x) * 4;

        // Blend: keep luminance from original, take hue/color from target
        const origLum = 0.299 * px[i] + 0.587 * px[i+1] + 0.114 * px[i+2];
        const targetLum = 0.299 * target.r + 0.587 * target.g + 0.114 * target.b;
        const lumRatio = targetLum > 0 ? origLum / targetLum : 1;

        px[i]   = Math.min(255, Math.round(target.r * lumRatio * 0.7 + px[i] * 0.3));
        px[i+1] = Math.min(255, Math.round(target.g * lumRatio * 0.7 + px[i+1] * 0.3));
        px[i+2] = Math.min(255, Math.round(target.b * lumRatio * 0.7 + px[i+2] * 0.3));
      }
    }
    ctxFilt.putImageData(imgData, 0, 0);

    // Reset slider to 50%
    updateSlider(0.5);
  }

  // Before/after slider
  let sliderDragging = false;

  function updateSlider(pct) {
    pct = Math.max(0, Math.min(1, pct));
    recolorSlider.style.left = (pct * 100) + '%';
    recolorFiltered.style.clipPath = `inset(0 ${(1 - pct) * 100}% 0 0)`;
  }

  function getSliderPct(e) {
    const rect = recolorCompareWrap.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX);
    return (cx - rect.left) / rect.width;
  }

  if (recolorCompareWrap) {
    recolorCompareWrap.addEventListener('mousedown', (e) => { sliderDragging = true; updateSlider(getSliderPct(e)); });
    recolorCompareWrap.addEventListener('touchstart', (e) => { sliderDragging = true; updateSlider(getSliderPct(e)); }, { passive: true });
    window.addEventListener('mousemove', (e) => { if (sliderDragging) updateSlider(getSliderPct(e)); });
    window.addEventListener('touchmove', (e) => { if (sliderDragging) updateSlider(getSliderPct(e)); }, { passive: true });
    window.addEventListener('mouseup', () => sliderDragging = false);
    window.addEventListener('touchend', () => sliderDragging = false);
  }

  // Download recolored
  if (recolorDownload) {
    recolorDownload.addEventListener('click', () => {
      recolorFiltered.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'paletto-recolored.png';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Recolored image downloaded');
      });
    });
  }

  // ── Color Blindness Floating Panel ──
  const cvdToggle = document.getElementById('cvd-toggle');
  const cvdDrawer = document.getElementById('cvd-drawer');
  const cvdBtns = document.querySelectorAll('.cvd-btn');
  const CVD_TYPES = ['normal','protanopia','deuteranopia','tritanopia','achromatopsia'];

  cvdToggle.addEventListener('click', () => {
    const open = cvdDrawer.hidden;
    cvdDrawer.hidden = !open;
    cvdToggle.classList.toggle('active', open);
  });

  // Close drawer when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.cvd-panel')) {
      cvdDrawer.hidden = true;
      cvdToggle.classList.remove('active');
    }
  });

  cvdBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      cvdBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const type = btn.dataset.cvd;

      // Remove all CVD classes from <html>
      CVD_TYPES.forEach(t => document.documentElement.classList.remove('cvd-' + t));

      if (type !== 'normal') {
        document.documentElement.classList.add('cvd-' + type);
      }
    });
  });

  // ── Export ──
  const exportSection = document.getElementById('export-section');
  const exportCanvas = document.getElementById('export-canvas');
  let currentPaletteColors = [];

  function showExport(colors) {
    currentPaletteColors = colors;
    exportSection.hidden = false;
  }

  document.getElementById('export-png').addEventListener('click', () => {
    if (!currentPaletteColors.length) return;
    downloadPNG(currentPaletteColors);
  });

  document.getElementById('export-svg').addEventListener('click', () => {
    if (!currentPaletteColors.length) return;
    downloadSVG(currentPaletteColors);
  });

  function downloadPNG(colors) {
    const count = colors.length;
    const swatchW = 120, swatchH = 120, gap = 12, pad = 24;
    const labelH = 44;
    const totalW = pad * 2 + count * swatchW + (count - 1) * gap;
    const totalH = pad + swatchH + labelH + pad + 40; // extra for title

    exportCanvas.width = totalW;
    exportCanvas.height = totalH;
    const ctx = exportCanvas.getContext('2d');

    // Background
    ctx.fillStyle = '#f5f3f0';
    ctx.beginPath();
    ctx.roundRect(0, 0, totalW, totalH, 16);
    ctx.fill();

    // Title
    ctx.fillStyle = '#2a2a2a';
    ctx.font = '600 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎨 Paletto', totalW / 2, pad + 16);

    const startY = pad + 36;

    colors.forEach((c, i) => {
      const x = pad + i * (swatchW + gap);

      // Swatch rounded rect
      ctx.fillStyle = c.hex;
      ctx.beginPath();
      ctx.roundRect(x, startY, swatchW, swatchH, 14);
      ctx.fill();

      // Hex label
      ctx.fillStyle = '#2a2a2a';
      ctx.font = '600 13px "SF Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(c.hex, x + swatchW / 2, startY + swatchH + 20);

      // Color name
      ctx.fillStyle = '#999';
      ctx.font = '500 11px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(colorName(c), x + swatchW / 2, startY + swatchH + 36);
    });

    exportCanvas.toBlob(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'palette.png';
      a.click();
      URL.revokeObjectURL(url);
      showToast('PNG swatch card downloaded');
    });
  }

  function downloadSVG(colors) {
    const count = colors.length;
    const swatchW = 100, swatchH = 100, gap = 12, pad = 20;
    const labelH = 40;
    const totalW = pad * 2 + count * swatchW + (count - 1) * gap;
    const totalH = pad + swatchH + labelH + pad + 32;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`;
    svg += `<rect width="${totalW}" height="${totalH}" rx="14" fill="#f5f3f0"/>`;
    svg += `<text x="${totalW/2}" y="${pad + 14}" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="14" font-weight="700" fill="#2a2a2a">🎨 Paletto</text>`;

    const startY = pad + 30;
    colors.forEach((c, i) => {
      const x = pad + i * (swatchW + gap);
      svg += `<rect x="${x}" y="${startY}" width="${swatchW}" height="${swatchH}" rx="12" fill="${c.hex}"/>`;
      svg += `<text x="${x + swatchW/2}" y="${startY + swatchH + 18}" text-anchor="middle" font-family="SF Mono,Menlo,monospace" font-size="11" font-weight="600" fill="#2a2a2a">${c.hex}</text>`;
      svg += `<text x="${x + swatchW/2}" y="${startY + swatchH + 32}" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="10" fill="#999">${colorName(c)}</text>`;
    });

    svg += `</svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'palette.svg';
    a.click();
    URL.revokeObjectURL(url);
    showToast('SVG file downloaded');
  }

  // ── Explore Art Movements ──
  const MOVEMENTS = [
    {
      movement: 'Impressionism',
      palettes: [
        { name: 'Monet\'s Garden', desc: 'Soft greens, water blues, and floral pinks', colors: ['#6b8f5e','#8ab4c8','#d4a0b0','#e8d8c0','#4a7060'] },
        { name: 'Golden Hour', desc: 'Warm sunset tones with lavender shadows', colors: ['#e8a050','#d07838','#8878a8','#f0c878','#5a5888'] },
        { name: 'Riverside', desc: 'Cool water reflections and misty greens', colors: ['#5a8aaa','#7aa8c0','#a0c0a0','#c8d8d0','#3a6878'] },
      ]
    },
    {
      movement: 'Pop Art',
      palettes: [
        { name: 'Warhol Brights', desc: 'Bold primaries with hot pink and electric yellow', colors: ['#e82050','#f0d020','#2080e0','#f08020','#1a1a1a'] },
        { name: 'Comic Strip', desc: 'Ben-Day dots palette — red, blue, yellow, black', colors: ['#d03030','#2060c0','#f0e040','#ffffff','#1a1a1a'] },
        { name: 'Neon Pop', desc: 'Fluorescent tones that demand attention', colors: ['#ff3090','#30ff90','#3090ff','#ffff30','#ff6030'] },
      ]
    },
    {
      movement: 'Bauhaus',
      palettes: [
        { name: 'Primary Geometry', desc: 'Pure red, blue, yellow on white and black', colors: ['#d82020','#2040a0','#e8c820','#ffffff','#1a1a1a'] },
        { name: 'Kandinsky Warm', desc: 'Warm yellows and reds with deep accents', colors: ['#e8c040','#c85040','#3a3a8a','#f0e0c0','#2a2a3a'] },
        { name: 'Klee Pastels', desc: 'Muted earth tones with geometric calm', colors: ['#c8a878','#8a7060','#b0a090','#d8c8b0','#5a4a3a'] },
      ]
    },
    {
      movement: 'Renaissance',
      palettes: [
        { name: 'Florentine Gold', desc: 'Rich golds, deep reds, and olive greens', colors: ['#c8a040','#8a2020','#4a6a3a','#e8d0a0','#2a1a10'] },
        { name: 'Venetian Light', desc: 'Warm skin tones with ultramarine blue', colors: ['#d8b898','#2a4a8a','#c89070','#f0e0c8','#1a2a50'] },
        { name: 'Chiaroscuro', desc: 'Dramatic light and shadow contrasts', colors: ['#0a0a08','#2a2018','#c8a050','#f0d870','#4a3818'] },
      ]
    },
    {
      movement: 'Abstract Expressionism',
      palettes: [
        { name: 'Rothko Fields', desc: 'Deep color fields — rust, navy, ochre', colors: ['#8b3a1a','#1e3a5c','#c47040','#b85c30','#0a1a30'] },
        { name: 'Pollock Splatter', desc: 'Chaotic energy — black, cream, red, blue', colors: ['#1a1a1a','#d8d0b0','#c83020','#e8c830','#2060a0'] },
        { name: 'De Kooning', desc: 'Fleshy pinks, aggressive yellows, raw whites', colors: ['#e0a090','#e8d050','#f0e8d8','#c86050','#4a4a80'] },
      ]
    },
    {
      movement: 'Art Nouveau',
      palettes: [
        { name: 'Mucha Botanical', desc: 'Organic greens, golds, and muted florals', colors: ['#7a9a60','#c8a848','#d0a8b0','#e8d8c0','#4a6838'] },
        { name: 'Tiffany Glass', desc: 'Jewel-toned stained glass colors', colors: ['#2a8a70','#c8a030','#6050a0','#e0c060','#1a5a48'] },
        { name: 'Peacock', desc: 'Iridescent teals, golds, and deep purples', colors: ['#1a7a7a','#c8a838','#4a2878','#40b0a0','#8a6818'] },
      ]
    },
    {
      movement: 'Minimalism',
      palettes: [
        { name: 'Monochrome', desc: 'Pure grayscale — elegant simplicity', colors: ['#1a1a1a','#4a4a4a','#8a8a8a','#c0c0c0','#f0f0f0'] },
        { name: 'Klein Blue', desc: 'International Klein Blue with white space', colors: ['#002fa7','#0038b8','#f8f8f8','#e0e0e0','#001880'] },
        { name: 'Warm Neutral', desc: 'Soft beiges and warm grays', colors: ['#e8e0d0','#d0c8b8','#b0a898','#f0ece0','#8a8078'] },
      ]
    },
    {
      movement: 'Surrealism',
      palettes: [
        { name: 'Dalí Desert', desc: 'Melting clocks — amber, sky blue, shadow', colors: ['#c8a84e','#5a7fa5','#d4c088','#8b6914','#3a2f1a'] },
        { name: 'Magritte Sky', desc: 'Impossible skies and bowler hat blacks', colors: ['#80b8d0','#c0c8d0','#2a2a2a','#a0c8e0','#4a8a40'] },
        { name: 'Dream Logic', desc: 'Ethereal purples, deep teals, and flesh tones', colors: ['#6a4890','#2a7878','#d8b098','#3a2860','#e0c8b0'] },
      ]
    },
  ];

  const exploreTabs = document.getElementById('explore-tabs');
  const exploreGrid = document.getElementById('explore-grid');
  let activeMovement = 'all';

  function initExplore() {
    // Tabs
    exploreTabs.innerHTML =
      `<button class="explore-tab active" data-movement="all">All</button>` +
      MOVEMENTS.map(m =>
        `<button class="explore-tab" data-movement="${m.movement}">${m.movement}</button>`
      ).join('');

    exploreTabs.querySelectorAll('.explore-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        exploreTabs.querySelectorAll('.explore-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        activeMovement = tab.dataset.movement;
        renderExplore();
      });
    });

    renderExplore();
  }

  function renderExplore() {
    const filtered = activeMovement === 'all'
      ? MOVEMENTS.flatMap(m => m.palettes.map(p => ({ ...p, movement: m.movement })))
      : MOVEMENTS.find(m => m.movement === activeMovement)?.palettes.map(p => ({ ...p, movement: activeMovement })) || [];

    exploreGrid.innerHTML = filtered.map(p => `
      <div class="explore-card" data-colors='${JSON.stringify(p.colors)}' title="Click to load this palette">
        <div class="explore-card-name">${p.name}</div>
        <div class="explore-card-desc">${p.movement} · ${p.desc}</div>
        <div class="explore-card-bar">
          ${p.colors.map(hex => `<span style="background:${hex}"></span>`).join('')}
        </div>
        <div class="explore-card-colors">
          ${p.colors.map(hex => `<code>${hex}</code>`).join('')}
        </div>
      </div>
    `).join('');

    exploreGrid.querySelectorAll('.explore-card').forEach(card => {
      card.addEventListener('click', () => {
        const hexes = JSON.parse(card.dataset.colors);
        const name = card.querySelector('.explore-card-name').textContent;
        const desc = card.querySelector('.explore-card-desc').textContent;
        showPaletteDetail(name, desc, hexes);
      });
    });
  }

  function showPaletteDetail(name, desc, hexes) {
    const detailContent = document.getElementById('detail-content');
    const parts = desc.split(' · ');
    const movement = parts[0] || '';
    const description = parts[1] || desc;

    const colors = hexes.map(hex => ({
      r: parseInt(hex.slice(1,3),16),
      g: parseInt(hex.slice(3,5),16),
      b: parseInt(hex.slice(5,7),16),
      hex
    }));

    detailContent.innerHTML = `
      <div class="detail-header">
        <div class="detail-movement">${movement}</div>
        <div class="detail-name">${name}</div>
        <div class="detail-desc">${description}</div>
      </div>
      <div class="detail-bar">
        ${hexes.map(hex => `<span style="background:${hex}" data-hex="${hex}" title="${hex}"></span>`).join('')}
      </div>
      <div class="detail-swatches">
        ${colors.map(c => `
          <div class="detail-swatch" data-hex="${c.hex}" title="Click to copy ${c.hex}">
            <div class="detail-swatch-color" style="background:${c.hex}"></div>
            <div class="detail-swatch-hex">${c.hex}</div>
            <div class="detail-swatch-name">${colorName(c)}</div>
          </div>
        `).join('')}
      </div>
      <div class="detail-actions">
        <button class="export-btn" id="detail-export-png"><span class="export-icon">🖼</span><span>Download PNG</span></button>
        <button class="export-btn" id="detail-export-svg"><span class="export-icon">✏️</span><span>Download SVG</span></button>
      </div>
    `;

    // Copy on click
    detailContent.querySelectorAll('[data-hex]').forEach(el => {
      el.addEventListener('click', () => copyHex(el.dataset.hex));
    });

    // Export buttons
    document.getElementById('detail-export-png').addEventListener('click', () => downloadPNG(colors));
    document.getElementById('detail-export-svg').addEventListener('click', () => downloadSVG(colors));

    showPage('detail');
  }

  initExplore();

  // ── History (Floating Panel) ──
  const historyToggle = document.getElementById('history-toggle');
  const historyDrawer = document.getElementById('history-drawer');
  const historyList = document.getElementById('history-list');
  const historyEmpty = document.getElementById('history-empty');
  const clearHistoryBtn = document.getElementById('clear-history-btn');

  if (historyToggle) {
    historyToggle.addEventListener('click', () => {
      const open = historyDrawer.hidden;
      historyDrawer.hidden = !open;
      historyToggle.classList.toggle('active', open);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.history-panel')) {
        historyDrawer.hidden = true;
        historyToggle.classList.remove('active');
      }
    });
  }

  function getHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
    catch { return []; }
  }

  function setHistory(h) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
  }

  function saveToHistory(colors) {
    const history = getHistory();
    const entry = {
      id: Date.now(),
      date: new Date().toLocaleString(),
      count: colors.length,
      colors: colors.map(c => c.hex),
    };
    history.unshift(entry);
    // Keep max 20 entries
    if (history.length > 20) history.length = 20;
    setHistory(history);
    renderHistory();
  }

  function renderHistory() {
    const history = getHistory();
    if (historyEmpty) historyEmpty.hidden = history.length > 0;
    if (history.length === 0) {
      historyList.innerHTML = '';
      return;
    }
    historyList.innerHTML = history.map(entry => `
      <div class="history-item" data-id="${entry.id}" title="Click to load this palette">
        <div class="history-meta">
          <span>${entry.date} · ${entry.count} colors</span>
          <button class="history-delete" data-delete="${entry.id}" title="Remove">✕</button>
        </div>
        <div class="history-colors">
          ${entry.colors.map(hex => `<span style="background:${hex}"></span>`).join('')}
        </div>
      </div>
    `).join('');

    historyList.querySelectorAll('.history-item').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.history-delete')) return;
        const entry = history.find(h => h.id === parseInt(el.dataset.id));
        if (entry) {
          const colors = entry.colors.map(hex => {
            const r = parseInt(hex.slice(1,3),16);
            const g = parseInt(hex.slice(3,5),16);
            const b = parseInt(hex.slice(5,7),16);
            return { r, g, b, hex };
          });
          renderPalette(colors);
          resultArea.hidden = false;
          uploadArea.hidden = true;
          showPage('upload');
          historyDrawer.hidden = true;
          historyToggle.classList.remove('active');
          showToast('Loaded palette from history');
        }
      });
    });

    historyList.querySelectorAll('.history-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.delete);
        const h = getHistory().filter(entry => entry.id !== id);
        setHistory(h);
        renderHistory();
        showToast('Removed from history');
      });
    });
  }

  if (clearHistoryBtn) clearHistoryBtn.addEventListener('click', () => {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    showToast('History cleared');
  });

  renderHistory();
})();
