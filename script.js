// Configurações do Projeto
const MOLDURA_BASE = 'img/moldura-base.png'; // Caminho da moldura fixa

const CELLS = [
    { 
        id: 'neutrofilo', 
        name: 'Neutrófilo', 
        imgPath: 'img/neutrofilo.png', // Imagem da célula (PNG com fundo removido)
        color: '#f8bbd0',
        phrase: "Estou na linha de frente da sua defesa! Combato bactérias para proteger seu organismo."
    },
    { 
        id: 'eosinofilo', 
        name: 'Eosinófilo', 
        imgPath: 'img/eosinofilo.png',
        color: '#ffcc80',
        phrase: "Tem parasitas por aí? Pode contar comigo! Também participo das reações alérgicas."
    },
    { 
        id: 'basofilo', 
        name: 'Basófilo', 
        imgPath: 'img/basofilo.png',
        color: '#d1c4e9',
        phrase: "Começou a alergia? Eu participo dessa reação liberando histamina!"
    },
    { 
        id: 'linfocito', 
        name: 'Linfócito', 
        imgPath: 'img/linfocito.png',
        color: '#b3e5fc',
        phrase: "Eu reconheço ameaças e ajudo seu organismo a construir uma defesa específica!"
    },
    { 
        id: 'celula-nk', 
        name: 'Célula NK', 
        imgPath: 'img/celula-nk.png',
        color: '#c8e6c9',
        phrase: "Encontrei uma célula infectada ou tumoral? Eu posso destruí-la!"
    }
];

// Elementos do DOM
const screens = {
    loading: document.getElementById('loading-screen'),
    camera: document.getElementById('camera-screen'),
    result: document.getElementById('result-screen')
};
const startBtn = document.getElementById('start-btn');
const video = document.getElementById('video');
const captureBtn = document.getElementById('capture-btn');
const switchBtn = document.getElementById('switch-camera');
const retakeBtn = document.getElementById('retake-btn');
const saveBtn = document.getElementById('save-btn');
const shareBtn = document.getElementById('share-btn');
const resultCanvas = document.getElementById('result-canvas');
const hiddenCanvas = document.getElementById('hidden-canvas');

// Variáveis de Estado
let stream = null;
let facingMode = 'user';
let selectedCell = null;
let finalImageBlob = null;

// --- 1. INICIALIZAÇÃO E CÂMERA ---

async function startCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    try {
        const constraints = {
            video: { 
                facingMode: facingMode,
                width: { ideal: 1080 },
                height: { ideal: 1920 }
            },
            audio: false
        };
        
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream;
        
        video.style.transform = facingMode === 'user' ? 'scaleX(-1)' : 'scaleX(1)';

        screens.loading.classList.remove('active');
        screens.result.classList.remove('active');
        screens.camera.classList.add('active');

    } catch (error) {
        console.error("Erro ao acessar a câmera:", error);
        alert("Não foi possível acessar a câmera. Verifique as permissões do seu navegador e se está acessando via HTTPS.");
    }
}

function switchCamera() {
    facingMode = facingMode === 'user' ? 'environment' : 'user';
    startCamera();
}

// --- 2. SORTEIO E CAPTURA ---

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

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    for(let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = ctx.measureText(testLine);
        const testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
            ctx.fillText(line, x, y);
            line = words[n] + ' ';
            y += lineHeight;
        } else {
            line = testLine;
        }
    }
    ctx.fillText(line, x, y);
}

function capturePhoto() {
    // 1. Sorteio Aleatório
    const randomIndex = Math.floor(Math.random() * CELLS.length);
    selectedCell = CELLS[randomIndex];

    // 2. Preparar Canvas
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    
    const targetWidth = 1080;
    const targetHeight = 1920; 
    
    hiddenCanvas.width = targetWidth;
    hiddenCanvas.height = targetHeight;
    const ctx = hiddenCanvas.getContext('2d');

    // Desenhar o vídeo no canvas (com correção de espelhamento)
    ctx.save();
    if (facingMode === 'user') {
        ctx.translate(targetWidth, 0);
        ctx.scale(-1, 1);
    }
    
    const videoAspect = videoWidth / videoHeight;
    const canvasAspect = targetWidth / targetHeight;
    
    let drawWidth = videoWidth;
    let drawHeight = videoHeight;
    let offsetX = 0;
    let offsetY = 0;

    if (videoAspect > canvasAspect) {
        drawWidth = videoHeight * canvasAspect;
        offsetX = (videoWidth - drawWidth) / 2;
    } else {
        drawHeight = videoWidth / canvasAspect;
        offsetY = (videoHeight - drawHeight) / 2;
    }

    ctx.drawImage(video, offsetX, offsetY, drawWidth, drawHeight, 0, 0, targetWidth, targetHeight);
    ctx.restore();

    // 3. Carregar as 3 imagens necessárias: célula, moldura base
    const cellImg = new Image();
    cellImg.src = selectedCell.imgPath;

    const frameImg = new Image();
    frameImg.src = MOLDURA_BASE;

    // Usar Promise.all para garantir que ambas carreguem antes de desenhar
    Promise.all([
        new Promise((resolve, reject) => {
            cellImg.onload = resolve;
            cellImg.onerror = () => reject(new Error("Erro ao carregar imagem da célula: " + selectedCell.imgPath));
        }),
        new Promise((resolve, reject) => {
            frameImg.onload = resolve;
            frameImg.onerror = () => reject(new Error("Erro ao carregar moldura base: " + MOLDURA_BASE));
        })
    ]).then(() => {
        // Desenhar a imagem da célula no canto superior esquerdo
        // Ajuste o tamanho e posição conforme o design da sua moldura base
        const cellSize = targetWidth * 0.25; // 25% da largura
        const cellX = targetWidth * 0.05; // Margem esquerda
        const cellY = targetHeight * 0.05; // Margem superior
        
        ctx.drawImage(cellImg, cellX, cellY, cellSize, cellSize);

        // Desenhar o Post-it com a frase
        drawPostIt(ctx, targetWidth, targetHeight, selectedCell);

        // Desenhar a moldura base por cima (para que as bordas fiquem visíveis)
        ctx.drawImage(frameImg, 0, 0, targetWidth, targetHeight);

        // 4. Finalizar e mostrar na tela de resultado
        resultCanvas.width = targetWidth;
        resultCanvas.height = targetHeight;
        const resultCtx = resultCanvas.getContext('2d');
        resultCtx.drawImage(hiddenCanvas, 0, 0);

        document.getElementById('result-title').innerText = `Você tirou: ${selectedCell.name}!`;
        
        hiddenCanvas.toBlob((blob) => {
            finalImageBlob = blob;
        }, 'image/jpeg', 0.95);

        screens.camera.classList.remove('active');
        screens.result.classList.add('active');
    }).catch((error) => {
        console.error(error);
        alert(error.message);
    });
}

// Função para desenhar o post-it
function drawPostIt(ctx, w, h, cell) {
    const padding = w * 0.05;
    const noteW = w * 0.45;
    const noteH = h * 0.15;
    const x = w - noteW - padding;
    const y = h - noteH - padding;

    // Sombra
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 5;
    ctx.shadowOffsetY = 5;

    // Fundo do Post-it
    ctx.fillStyle = '#fff9c4';
    drawRoundedRect(ctx, x, y, noteW, noteH, 10);
    ctx.fill();
    
    // Fita adesiva decorativa
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(x + noteW/2 - 30, y - 10, 60, 20);

    // Resetar sombra
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Texto
    ctx.fillStyle = '#333';
    ctx.font = `bold ${w * 0.025}px Arial`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    
    wrapText(ctx, cell.phrase, x + 15, y + 15, noteW - 30, w * 0.035);
}

// --- 3. AÇÕES DE RESULTADO ---

function saveImage() {
    if (!finalImageBlob) return;
    const url = URL.createObjectURL(finalImageBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cabine-imunologia-${selectedCell.id}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

async function shareImage() {
    if (!finalImageBlob) return;

    const file = new File([finalImageBlob], `cabine-imunologia.jpg`, { type: 'image/jpeg' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({
                files: [file],
                title: 'Cabine Imunológica',
                text: `Descobri que minha célula de defesa é o ${selectedCell.name}!`
            });
        } catch (error) {
            console.error('Erro ao compartilhar:', error);
        }
    } else {
        alert("Seu dispositivo não suporta o compartilhamento direto. A imagem será salva na galeria.");
        saveImage();
    }
}

// --- 4. EVENT LISTENERS ---

startBtn.addEventListener('click', startCamera);
switchBtn.addEventListener('click', switchCamera);
captureBtn.addEventListener('click', capturePhoto);
retakeBtn.addEventListener('click', () => {
    screens.result.classList.remove('active');
    screens.camera.classList.add('active');
});
saveBtn.addEventListener('click', saveImage);
shareBtn.addEventListener('click', shareImage);
