// ============================================
// CONFIGURAÇÕES DO PROJETO
// ============================================

const MOLDURA_BASE = 'img/moldura-base.png';

const CELLS = [
    {
        id: 'neutrofilo',
        name: 'Neutrófilo',
        imgPath: 'img/neutrofilo.png',
        phrase: "Estou na linha de frente da sua defesa! Combato bactérias para proteger seu organismo."
    },
    {
        id: 'eosinofilo',
        name: 'Eosinófilo',
        imgPath: 'img/eosinofilo.png',
        phrase: "Tem parasitas por aí? Pode contar comigo! Também participo das reações alérgicas."
    },
    {
        id: 'basofilo',
        name: 'Basófilo',
        imgPath: 'img/basofilo.png',
        phrase: "Começou a alergia? Eu participo dessa reação liberando histamina!"
    },
    {
        id: 'linfocito',
        name: 'Linfócito',
        imgPath: 'img/linfocito.png',
        phrase: "Eu reconheço ameaças e ajudo seu organismo a construir uma defesa específica!"
    },
    {
        id: 'celula-nk',
        name: 'Célula NK',
        imgPath: 'img/celula-nk.png',
        phrase: "Encontrei uma célula infectada ou tumoral? Eu posso destruí-la!"
    },
    {
        id: 'monocito',
        name: 'Monócito',
        imgPath: 'img/monocito.png',
        phrase: "Sou especialista em fagocitose! Engulo invasores e posso me transformar em macrófago."
    }
];

// ============================================
// ELEMENTOS DO DOM
// ============================================

const screens = {
    loading: document.getElementById('loading-screen'),
    result: document.getElementById('result-screen')
};

const startBtn = document.getElementById('start-btn');
const retakeBtn = document.getElementById('retake-btn');
const saveBtn = document.getElementById('save-btn');
const shareBtn = document.getElementById('share-btn');

const resultCanvas = document.getElementById('result-canvas');
const hiddenCanvas = document.getElementById('hidden-canvas');
const cameraInput = document.getElementById('camera-input');

// ============================================
// VARIÁVEIS DE ESTADO
// ============================================

let selectedCell = null;
let finalImageBlob = null;

// ============================================
// CACHE DE IMAGENS (corrige carregamento intermitente)
// ============================================

const imageCache = new Map();

function loadImage(path) {
    if (imageCache.has(path)) {
        return imageCache.get(path);
    }

    const promise = new Promise((resolve, reject) => {
        const img = new Image();

        img.onload = () => resolve(img);
        img.onerror = () => reject(
            new Error('Erro ao carregar imagem: ' + path)
        );

        img.src = path;
    });

    imageCache.set(path, promise);
    return promise;
}

// Pré-carrega moldura e todas as células em background
function preloadAssets() {
    loadImage(MOLDURA_BASE).catch(() => null);
    CELLS.forEach(cell => {
        loadImage(cell.imgPath).catch(() => null);
    });
}

// ============================================
// 1. ACIONAR A CÂMERA NATIVA
// ============================================

function openNativeCamera() {
    // Limpa ANTES de abrir (evita abortar leitura em andamento)
    cameraInput.value = '';
    cameraInput.click();
}

cameraInput.addEventListener('change', async (event) => {
    const file = event.target.files[0];

    if (!file) return;

    setActionButtonsState(false);
    finalImageBlob = null;

    try {
        let bitmap;

        if ('createImageBitmap' in window) {
            try {
                bitmap = await createImageBitmap(file, {
                    imageOrientation: 'from-image'
                });
            } catch (error) {
                // Fallback: alguns WebViews não suportam imageOrientation
                bitmap = await loadImageFromFile(file);
            }
        } else {
            bitmap = await loadImageFromFile(file);
        }

        // Reduz foto gigante antes de processar (evita travamento)
        bitmap = await resizeUserImage(bitmap);

        await processImage(bitmap);

    } catch (error) {
        console.error('Erro ao carregar imagem:', error);
        alert('Não foi possível carregar a imagem. Tente novamente.');
    }
});

function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            const img = new Image();

            img.onload = () => resolve(img);
            img.onerror = () => reject(
                new Error('Erro ao carregar imagem do arquivo.')
            );

            img.src = event.target.result;
        };

        reader.onerror = () => reject(
            new Error('Erro ao ler arquivo.')
        );

        reader.readAsDataURL(file);
    });
}

// Reduz a foto do usuário para no máximo 2000px no lado maior
async function resizeUserImage(bitmap, maxSide = 2000) {
    const w = bitmap.width || bitmap.naturalWidth;
    const h = bitmap.height || bitmap.naturalHeight;

    if (!w || !h) return bitmap;

    const scale = Math.min(1, maxSide / Math.max(w, h));
    if (scale === 1) return bitmap;

    const c = document.createElement('canvas');
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);

    const ctx = c.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);

    // Fecha bitmap original se possível (libera memória)
    if (bitmap.close) {
        try { bitmap.close(); } catch (e) {}
    }

    if ('createImageBitmap' in window) {
        return await createImageBitmap(c);
    }
    return c;
}

// ============================================
// 2. AJUSTAR FOTO SEM DEFORMAR
// ============================================

function drawImageCover(ctx, img, width, height) {
    const sourceWidth = img.width || img.naturalWidth;
    const sourceHeight = img.height || img.naturalHeight;

    const sourceAspect = sourceWidth / sourceHeight;
    const targetAspect = width / height;

    let cropX = 0;
    let cropY = 0;
    let cropWidth = sourceWidth;
    let cropHeight = sourceHeight;

    if (sourceAspect > targetAspect) {
        cropWidth = sourceHeight * targetAspect;
        cropX = (sourceWidth - cropWidth) / 2;
    } else {
        cropHeight = sourceWidth / targetAspect;
        cropY = (sourceHeight - cropHeight) / 2;
    }

    ctx.drawImage(
        img,
        cropX,
        cropY,
        cropWidth,
        cropHeight,
        0,
        0,
        width,
        height
    );
}

// ============================================
// 3. QUEBRAR TEXTO EM LINHAS
// ============================================

function getLines(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';

    for (const word of words) {
        const testLine = line
            ? line + ' ' + word
            : word;

        if (
            ctx.measureText(testLine).width > maxWidth &&
            line !== ''
        ) {
            lines.push(line);
            line = word;
        } else {
            line = testLine;
        }
    }

    if (line) lines.push(line);

    return lines;
}

// ============================================
// 4. CONTROLE DOS BOTÕES
// ============================================

function setActionButtonsState(enabled) {
    saveBtn.disabled = !enabled;
    shareBtn.disabled = !enabled;

    saveBtn.style.opacity = enabled ? '1' : '0.5';
    shareBtn.style.opacity = enabled ? '1' : '0.5';

    saveBtn.style.pointerEvents = enabled ? 'auto' : 'none';
    shareBtn.style.pointerEvents = enabled ? 'auto' : 'none';
}

// ============================================
// 5. DESENHAR A CÉLULA SEM DEFORMAR
// ============================================

function drawCellImage(ctx, img, x, y, maxWidth, maxHeight) {
    const imgWidth = img.naturalWidth || img.width;
    const imgHeight = img.naturalHeight || img.height;

    const scale = Math.min(
        maxWidth / imgWidth,
        maxHeight / imgHeight
    );

    const drawWidth = imgWidth * scale;
    const drawHeight = imgHeight * scale;

    const drawX = x + (maxWidth - drawWidth) / 2;
    const drawY = y + (maxHeight - drawHeight) / 2;

    ctx.drawImage(
        img,
        drawX,
        drawY,
        drawWidth,
        drawHeight
    );
}

// ============================================
// 6. PROCESSAMENTO E COMPOSIÇÃO DA IMAGEM
// ============================================

async function processImage(userImg) {
    try {
        const randomIndex = Math.floor(
            Math.random() * CELLS.length
        );

        selectedCell = CELLS[randomIndex];

        const [frameImg, cellImg] = await Promise.all([
            loadImage(MOLDURA_BASE),
            loadImage(selectedCell.imgPath)
        ]);

        const targetWidth = frameImg.naturalWidth;
        const targetHeight = frameImg.naturalHeight;

        if (!targetWidth || !targetHeight) {
            throw new Error('Não foi possível identificar o tamanho da moldura.');
        }

        hiddenCanvas.width = targetWidth;
        hiddenCanvas.height = targetHeight;

        const ctx = hiddenCanvas.getContext('2d');

        if (!ctx) {
            throw new Error('Não foi possível preparar a imagem.');
        }

        // FOTO
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);

        drawImageCover(
            ctx,
            userImg,
            targetWidth,
            targetHeight
        );

        // MOLDURA
        ctx.drawImage(
            frameImg,
            0,
            0,
            targetWidth,
            targetHeight
        );

              // ========================================
        // POST-IT: POSICIONAMENTO DOS ELEMENTOS
        // ========================================

        // Área do papel (o retângulo verde)
        const areaX = targetWidth * 0.58;
        const areaY = targetHeight * 0.58;
        const areaW = targetWidth * 0.36;
        const areaH = targetHeight * 0.24;

        // CÉLULA (parte superior do post-it)
        const cellX = areaX + areaW * 0.05;
        const cellY = areaY + areaH * 0.05;

        const cellMaxW = areaW * 0.90;
        // Reduzi um pouco a altura máxima da célula para não empurrar o texto
        const cellMaxH = areaH * 0.45; 

        drawCellImage(
            ctx,
            cellImg,
            cellX,
            cellY,
            cellMaxW,
            cellMaxH
        );

        // FRASE (parte inferior do post-it)
        const textX = areaX + areaW * 0.05;
        // Subi o texto para começar logo abaixo da célula
        const textY = areaY + areaH * 0.50;

        const textW = areaW * 0.90;
        // Ajustei a altura da caixa de texto para caber dentro do papel
        const textH = areaH * 0.45;

        const textPadding = textW * 0.025;
        const maxTextWidth = textW - textPadding * 2;

        ctx.save();

        ctx.beginPath();
        ctx.rect(
            textX,
            textY,
            textW,
            textH
        );
        ctx.clip();

        ctx.fillStyle = '#333333';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const centerX = textX + textW / 2;
        const centerY = textY + textH / 2;

        ctx.translate(centerX, centerY);
        ctx.rotate(-0.02);

        let fontSize = areaH * 0.105;
        let lineHeight;
        let lines;

        do {
            ctx.font = `bold ${fontSize}px "Times New Roman"`;
            lineHeight = fontSize * 1.12;

            lines = getLines(
                ctx,
                selectedCell.phrase,
                maxTextWidth
            );

            if (
                lines.length * lineHeight <= textH ||
                fontSize <= 7
            ) {
                break;
            }

            fontSize -= 0.5;

        } while (fontSize >= 7);

        const totalTextHeight = lines.length * lineHeight;

        let currentY =
            (textH - totalTextHeight) / 2 +
            lineHeight / 2;

        for (const line of lines) {
            ctx.fillText(
                line,
                0,
                currentY
            );

            currentY += lineHeight;
        }

        ctx.restore();

        // ========================================
        // MOSTRAR RESULTADO
        // ========================================

        resultCanvas.width = targetWidth;
        resultCanvas.height = targetHeight;

        const resultCtx = resultCanvas.getContext('2d');

        if (!resultCtx) {
            throw new Error('Não foi possível exibir o resultado.');
        }

        resultCtx.drawImage(hiddenCanvas, 0, 0);

        document.getElementById('result-title').innerText =
            `Você tirou: ${selectedCell.name}!`;

        // ========================================
        // GERAR IMAGEM FINAL
        // ========================================

        const blob = await new Promise((resolve, reject) => {
            hiddenCanvas.toBlob((result) => {
                if (result) {
                    resolve(result);
                    return;
                }

                hiddenCanvas.toBlob((result2) => {
                    if (!result2) {
                        reject(
                            new Error('Não foi possível gerar a imagem final.')
                        );
                        return;
                    }

                    resolve(result2);

                }, 'image/jpeg', 0.85);

            }, 'image/jpeg', 0.95);
        });

        finalImageBlob = blob;

        setActionButtonsState(true);

        screens.loading.classList.remove('active');
        screens.result.classList.add('active');

    } catch (error) {
        console.error('Erro no processamento:', error);

        finalImageBlob = null;
        setActionButtonsState(false);

        alert(
            error.message || 'Erro ao montar a imagem. Tente novamente.'
        );
    }
}

// ============================================
// 7. SALVAR IMAGEM
// ============================================

function saveImage() {
    if (!finalImageBlob) return;

    const url = URL.createObjectURL(finalImageBlob);
    const a = document.createElement('a');

    a.href = url;
    a.download = `cabine-imunologia-${selectedCell.id}.jpg`;

    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}

// ============================================
// 8. COMPARTILHAR IMAGEM
// ============================================

async function shareImage() {
    if (!finalImageBlob) return;

    const file = new File(
        [finalImageBlob],
        'cabine-imunologia.jpg',
        { type: 'image/jpeg' }
    );

    if (
        navigator.canShare &&
        navigator.canShare({ files: [file] })
    ) {
        try {
            await navigator.share({
                files: [file],
                title: 'Cabine Imunológica',
                text: `Descobri que minha célula de defesa é o ${selectedCell.name}!`
            });

        } catch (error) {
            if (error.name !== 'AbortError') {
                console.error('Erro ao compartilhar:', error);
            }
        }

    } else {
        alert(
            'Seu dispositivo não suporta o compartilhamento direto. A imagem será salva na galeria.'
        );

        saveImage();
    }
}

// ============================================
// 9. EVENT LISTENERS
// ============================================

startBtn.addEventListener('click', openNativeCamera);

retakeBtn.addEventListener('click', () => {
    screens.result.classList.remove('active');
    screens.loading.classList.add('active');

    setActionButtonsState(false);
    finalImageBlob = null;

    openNativeCamera();
});

saveBtn.addEventListener('click', saveImage);
shareBtn.addEventListener('click', shareImage);

// ============================================
// 10. INICIALIZAÇÃO
// ============================================

setActionButtonsState(false);
preloadAssets();   // <-- pré-carrega moldura e células em background
