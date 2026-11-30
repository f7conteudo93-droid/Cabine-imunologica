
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
        // Sortear uma célula
        const randomIndex = Math.floor(
            Math.random() * CELLS.length
        );

        selectedCell = CELLS[randomIndex];

        // Carregar moldura e célula
        const [frameImg, cellImg] = await Promise.all([
            loadImage(MOLDURA_BASE),
            loadImage(selectedCell.imgPath)
        ]);

        // Manter dimensões originais da moldura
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
        // 7.3 - ORGANIZAÇÃO DO POST-IT
        // ----------------------------------------

        // Área de referência do post-it
        const areaX = targetWidth * 0.65;
        const areaY = targetHeight * 0.72;
        const areaW = targetWidth * 0.30;
        const areaH = targetHeight * 0.22;

        // ----------------------------------------
        // 7.4 - NOME DA CÉLULA
        // ----------------------------------------

        const nameX = areaX + areaW * 0.05;
        const nameY = areaY + areaH * 0.08;
        const nameW = areaW * 0.38;

        ctx.save();

        ctx.fillStyle = '#555555';
        ctx.font = `bold ${areaH * 0.065}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillText(
            selectedCell.name,
            nameX + nameW / 2,
            nameY,
            nameW
        );

        ctx.restore();

        // ----------------------------------------
        // 7.5 - IMAGEM DA CÉLULA
        // ----------------------------------------

        // Imagem maior na lateral esquerda
        const cellX = areaX + areaW * 0.05;
        const cellY = areaY + areaH * 0.17;

        const cellMaxW = areaW * 0.36;
        const cellMaxH = areaH * 0.49;

        drawCellImage(
            ctx,
            cellImg,
            cellX,
            cellY,
            cellMaxW,
            cellMaxH
        );

        // ----------------------------------------
        // 7.6 - FRASE AO LADO E ABAIXO DA CÉLULA
        // ----------------------------------------

        // Área à direita da imagem
        // Mantém distância da região do microscópio
        const rightX = areaX + areaW * 0.44;
        const rightY = areaY + areaH * 0.23;
        const rightW = areaW * 0.29;
        const rightH = areaH * 0.44;

        // Área abaixo da imagem
        // Também não avança até o microscópio
        const bottomX = areaX + areaW * 0.06;
        const bottomY = areaY + areaH * 0.70;
        const bottomW = areaW * 0.69;
        const bottomH = areaH * 0.25;

        ctx.save();

        ctx.fillStyle = '#333333';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        // Ajustar tamanho da fonte até a frase caber
        let fontSize = areaH * 0.065;
        let lineHeight;
        let rightLines;
        let bottomLines;

        function calculateTextLayout(size) {
            ctx.font = `bold ${size}px Arial`;

            const heightPerLine = size * 1.16;

            const firstLines = getLines(
                ctx,
                selectedCell.phrase,
                rightW
            );

            // Distribuir palavras primeiro na área lateral
            // e depois continuar na área inferior
            const words = selectedCell.phrase.split(' ');
            const firstAreaLines = [];
            const secondAreaLines = [];

            let wordIndex = 0;

            for (let i = 0; i < firstLines.length; i++) {
                firstAreaLines.push(firstLines[i]);
                wordIndex += firstLines[i].split(' ').length;

                if (
                    (i + 1) * heightPerLine > rightH
                ) {
                    firstAreaLines.pop();
                    wordIndex -= firstLines[i].split(' ').length;
                    break;
                }
            }

            let currentLine = '';

            while (wordIndex < words.length) {
                const word = words[wordIndex];
                const testLine = currentLine
                    ? currentLine + ' ' + word
                    : word;

                if (
                    ctx.measureText(testLine).width > bottomW &&
                    currentLine !== ''
                ) {
                    secondAreaLines.push(currentLine);
                    currentLine = word;
                } else {
                    currentLine = testLine;
                }

                wordIndex++;

                if (
                    (secondAreaLines.length + 1) * heightPerLine > bottomH
                ) {
                    return {
                        fits: false,
                        firstAreaLines,
                        secondAreaLines
                    };
                }
            }

            if (currentLine) {
                secondAreaLines.push(currentLine);
            }

            return {
                fits:
                    secondAreaLines.length * heightPerLine <= bottomH,
                firstAreaLines,
                secondAreaLines
            };
        }

        let layout;

        do {
            lineHeight = fontSize * 1.16;
            layout = calculateTextLayout(fontSize);

            if (layout.fits || fontSize <= 10) {
                break;
            }

            fontSize -= 0.5;

        } while (fontSize >= 10);

        ctx.font = `bold ${fontSize}px Arial`;
        lineHeight = fontSize * 1.16;

        // Escrever primeira parte à direita da célula
        let currentY = rightY;

        for (const line of layout.firstAreaLines) {
            ctx.fillText(
                line,
                rightX,
                currentY,
                rightW
            );

            currentY += lineHeight;
        }

        // Continuar a frase abaixo da célula
        currentY = bottomY;

        for (const line of layout.secondAreaLines) {
            ctx.fillText(
                line,
                bottomX,
                currentY,
                bottomW
            );

            currentY += lineHeight;
        }

        ctx.restore();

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
