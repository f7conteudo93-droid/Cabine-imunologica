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

            img.onload = () => {
                // O navegador moderno já aplica EXIF automaticamente ao renderizar <img>,
                // então a imagem já vem com a orientação correta.
                resolve(img);
            };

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
// 3. AJUSTAR FOTO SEM CORTAR (LETTERBOX)
// ============================================

function drawImageContain(ctx, img, width, height) {
    const sourceWidth = img.width || img.naturalWidth;
    const sourceHeight = img.height || img.naturalHeight;

    const sourceAspect = sourceWidth / sourceHeight;
    const targetAspect = width / height;

    let drawWidth, drawHeight, offsetX, offsetY;

    if (sourceAspect > targetAspect) {
        drawWidth = width;
        drawHeight = width / sourceAspect;
        offsetX = 0;
        offsetY = (height - drawHeight) / 2;
    } else {
        drawHeight = height;
        drawWidth = height * sourceAspect;
        offsetX = (width - drawWidth) / 2;
        offsetY = 0;
    }

    // Fundo branco para preencher as faixas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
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
// 6. ORGANIZAR A FRASE EM DUAS ÁREAS
// ============================================

function fitTextInAreas(ctx, phrase, fontSize, rightArea, bottomArea) {
    ctx.font = `bold ${fontSize}px Arial`;

    const lineHeight = fontSize * 1.16;
    const words = phrase.split(' ');

    function fillArea(startIndex, area) {
        const maxLines = Math.floor(area.height / lineHeight);
        const lines = [];

        let currentLine = '';
        let index = startIndex;

        while (index < words.length && lines.length < maxLines) {
            const testLine = currentLine
                ? currentLine + ' ' + words[index]
                : words[index];

            if (ctx.measureText(testLine).width <= area.width) {
                currentLine = testLine;
                index++;
            } else if (currentLine) {
                lines.push(currentLine);
                currentLine = '';
            } else {
                break;
            }
        }

        if (currentLine && lines.length < maxLines) {
            lines.push(currentLine);
        }

        return {
            lines,
            nextIndex: index
        };
    }

    const rightResult = fillArea(0, rightArea);

    const bottomResult = fillArea(
        rightResult.nextIndex,
        bottomArea
    );

    return {
        rightLines: rightResult.lines,
        bottomLines: bottomResult.lines,
        fits: bottomResult.nextIndex === words.length,
        lineHeight
    };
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
        // 7.1 - DESENHAR A FOTO (SEM CORTES)
        // ----------------------------------------

        drawImageContain(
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
        // 7.3 - ÁREA DO POST-IT
        // ----------------------------------------

        const areaX = targetWidth * 0.65;
        const areaY = targetHeight * 0.72;
        const areaW = targetWidth * 0.30;
        const areaH = targetHeight * 0.22;

        // ----------------------------------------
        // 7.4 - IMAGEM DA CÉLULA
        // ----------------------------------------

        const cellX = areaX + areaW * 0.02;
        const cellY = areaY + areaH * 0.10;

        const cellMaxW = areaW * 0.41;
        const cellMaxH = areaH * 0.68;

        drawCellImage(
            ctx,
            cellImg,
            cellX,
            cellY,
            cellMaxW,
            cellMaxH
        );

        // ----------------------------------------
        // 7.5 - ÁREAS DA FRASE
        // ----------------------------------------

        // Parte da frase à direita da célula
        const rightArea = {
            x: areaX + areaW * 0.47,
            y: areaY + areaH * 0.15,
            width: areaW * 0.27,
            height: areaH * 0.47
        };

        // Continuação da frase abaixo da célula
        const bottomArea = {
            x: areaX + areaW * 0.04,
            y: areaY + areaH * 0.76,
            width: areaW * 0.72,
            height: areaH * 0.21
        };

        // ----------------------------------------
        // 7.6 - AJUSTAR E ESCREVER A FRASE
        // ----------------------------------------

        ctx.save();

        ctx.fillStyle = '#333333';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        let fontSize = areaH * 0.065;
        let layout;

        // Reduzir a fonte somente se necessário
        while (fontSize >= 8) {
            layout = fitTextInAreas(
                ctx,
                selectedCell.phrase,
                fontSize,
                rightArea,
                bottomArea
            );

            if (layout.fits) {
                break;
            }

            fontSize -= 0.5;
        }

        // Se mesmo com fonte mínima não couber, reduzir a célula
        // e aumentar as áreas de texto
        if (!layout.fits) {
            // Reduzir célula para 30% e expandir áreas de texto
            const newCellMaxW = areaW * 0.30;
            const newCellMaxH = areaH * 0.50;

            drawCellImage(
                ctx,
                cellImg,
                cellX,
                cellY,
                newCellMaxW,
                newCellMaxH
            );

            // Recalcular áreas com mais espaço para texto
            const newRightArea = {
                x: areaX + areaW * 0.36,
                y: areaY + areaH * 0.10,
                width: areaW * 0.38,
                height: areaH * 0.50
            };

            const newBottomArea = {
                x: areaX + areaW * 0.04,
                y: areaY + areaH * 0.65,
                width: areaW * 0.72,
                height: areaH * 0.30
            };

            // Tentar novamente com fonte menor
            fontSize = areaH * 0.055;

            while (fontSize >= 6) {
                layout = fitTextInAreas(
                    ctx,
                    selectedCell.phrase,
                    fontSize,
                    newRightArea,
                    newBottomArea
                );

                if (layout.fits) {
                    break;
                }

                fontSize -= 0.5;
            }

            // Desenhar com as novas áreas
            ctx.font = `bold ${fontSize}px Arial`;

            let currentY = newRightArea.y;
            for (const line of layout.rightLines) {
                ctx.fillText(line, newRightArea.x, currentY, newRightArea.width);
                currentY += layout.lineHeight;
            }

            currentY = newBottomArea.y;
            for (const line of layout.bottomLines) {
                ctx.fillText(line, newBottomArea.x, currentY, newBottomArea.width);
                currentY += layout.lineHeight;
            }

            ctx.restore();
        } else {
            // Desenhar com as áreas originais
            ctx.font = `bold ${fontSize}px Arial`;

            let currentY = rightArea.y;
            for (const line of layout.rightLines) {
                ctx.fillText(line, rightArea.x, currentY, rightArea.width);
                currentY += layout.lineHeight;
            }

            currentY = bottomArea.y;
            for (const line of layout.bottomLines) {
                ctx.fillText(line, bottomArea.x, currentY, bottomArea.width);
                currentY += layout.lineHeight;
            }

            ctx.restore();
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

        // Não repetir o nome que já aparece na imagem
        document.getElementById('result-title').innerText =
            'Sua célula de defesa está na imagem!';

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
