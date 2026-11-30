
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
// 1. ACIONAR A CÂMERA NATIVA
// ============================================

function openNativeCamera() {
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
                bitmap = await loadImageFromFile(file);
            }
        } else {
            bitmap = await loadImageFromFile(file);
        }

        await processImage(bitmap);

    } catch (error) {
        console.error('Erro ao carregar imagem:', error);
        alert('Não foi possível carregar a imagem. Tente novamente.');

    } finally {
        cameraInput.value = '';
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

// ============================================
// 2. CARREGAR IMAGENS DO PROJETO
// ============================================

function loadImage(path) {
    return new Promise((resolve, reject) => {
        const img = new Image();

        img.onload = () => resolve(img);

        img.onerror = () => reject(
            new Error('Erro ao carregar imagem: ' + path)
        );

        img.src = path;
    });
}

// ============================================
// 3. AJUSTAR FOTO SEM DEFORMAR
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
// 4. QUEBRAR TEXTO EM LINHAS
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

    if (line) {
        lines.push(line);
    }

    return lines;
}

// ============================================
// 5. CONTROLE DOS BOTÕES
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
// 6. DESENHAR A CÉLULA SEM DEFORMAR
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
// 7. PROCESSAMENTO E COMPOSIÇÃO DA IMAGEM
// ============================================

async function processImage(userImg) {
    try {
        // Selecionar uma célula aleatoriamente
        const randomIndex = Math.floor(
            Math.random() * CELLS.length
        );

        selectedCell = CELLS[randomIndex];

        // Carregar moldura e célula
        const [frameImg, cellImg] = await Promise.all([
            loadImage(MOLDURA_BASE),
            loadImage(selectedCell.imgPath)
        ]);

        // Usar as dimensões originais da moldura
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

        // ----------------------------------------
        // 7.1 - DESENHAR A FOTO
        // ----------------------------------------

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);

        drawImageCover(
            ctx,
            userImg,
            targetWidth,
            targetHeight
        );

        // ----------------------------------------
        // 7.2 - DESENHAR A MOLDURA
        // ----------------------------------------

        ctx.drawImage(
            frameImg,
            0,
            0,
            targetWidth,
            targetHeight
        );

        // ----------------------------------------
        // 7.3 - ÁREA DO POST-IT BRANCO
        // ----------------------------------------

        // Coordenadas proporcionais à moldura original
        const areaX = targetWidth * 0.665;
        const areaY = targetHeight * 0.755;
        const areaW = targetWidth * 0.285;
        const areaH = targetHeight * 0.175;

        // ----------------------------------------
        // 7.4 - DIVISÃO ENTRE CÉLULA E FRASE
        // ----------------------------------------

        // 32% para a imagem da célula
        // 68% para a frase
        const cellAreaW = areaW * 0.32;
        const textAreaW = areaW * 0.68;

        const cellPadding = cellAreaW * 0.08;

        const cellX = areaX + cellPadding;
        const cellY = areaY + areaH * 0.12;

        const cellMaxW = cellAreaW - cellPadding * 2;
        const cellMaxH = areaH * 0.76;

        // ----------------------------------------
        // 7.5 - DESENHAR A CÉLULA
        // ----------------------------------------

        drawCellImage(
            ctx,
            cellImg,
            cellX,
            cellY,
            cellMaxW,
            cellMaxH
        );

        // ----------------------------------------
        // 7.6 - ESCREVER A FRASE
        // ----------------------------------------

        const textAreaX = areaX + cellAreaW;

        const textPaddingX = textAreaW * 0.07;
        const textPaddingY = areaH * 0.10;

        const maxTextWidth = textAreaW - textPaddingX * 2;
        const maxTextHeight = areaH - textPaddingY * 2;

        ctx.fillStyle = '#333333';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        let fontSize = areaH * 0.13;
        let lineHeight;
        let lines;

        // Diminuir a fonte até a frase caber
        do {
            ctx.font = `bold ${fontSize}px Arial`;

            lineHeight = fontSize * 1.25;

            lines = getLines(
                ctx,
                selectedCell.phrase,
                maxTextWidth
            );

            if (
                lines.length * lineHeight <= maxTextHeight ||
                fontSize <= 12
            ) {
                break;
            }

            fontSize -= 1;

        } while (fontSize >= 12);

        // Centralizar o texto verticalmente
        const totalTextHeight = lines.length * lineHeight;

        let textY =
            areaY +
            (areaH - totalTextHeight) / 2 +
            lineHeight / 2;

        for (const line of lines) {
            ctx.fillText(
                line,
                textAreaX + textPaddingX,
                textY
            );

            textY += lineHeight;
        }

        // ----------------------------------------
        // 7.7 - MOSTRAR RESULTADO
        // ----------------------------------------

        resultCanvas.width = targetWidth;
        resultCanvas.height = targetHeight;

        const resultCtx = resultCanvas.getContext('2d');

        if (!resultCtx) {
            throw new Error('Não foi possível exibir o resultado.');
        }

        resultCtx.drawImage(
            hiddenCanvas,
            0,
            0
        );

        document.getElementById('result-title').innerText =
            `Você tirou: ${selectedCell.name}!`;

        // ----------------------------------------
        // 7.8 - GERAR IMAGEM FINAL
        // ----------------------------------------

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
// 8. SALVAR IMAGEM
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
// 9. COMPARTILHAR IMAGEM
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
// 10. EVENT LISTENERS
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
// 11. INICIALIZAÇÃO
// ============================================

setActionButtonsState(false);
