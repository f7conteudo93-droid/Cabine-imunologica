        // ----------------------------------------
        // 7.3 - ORGANIZAÇÃO DO POST-IT
        // ----------------------------------------

        const areaX = targetWidth * 0.65;
        const areaY = targetHeight * 0.72;
        const areaW = targetWidth * 0.30;
        const areaH = targetHeight * 0.22;

        // ----------------------------------------
        // 7.4 - IMAGEM DA CÉLULA
        // ----------------------------------------

        // Imagem maior e posicionada à esquerda
        const cellX = areaX + areaW * 0.015;
        const cellY = areaY + areaH * 0.08;

        const cellMaxW = areaW * 0.44;
        const cellMaxH = areaH * 0.65;

        drawCellImage(
            ctx,
            cellImg,
            cellX,
            cellY,
            cellMaxW,
            cellMaxH
        );

        // ----------------------------------------
        // 7.5 - FRASE AO LADO E ABAIXO DA CÉLULA
        // ----------------------------------------

        const rightX = areaX + areaW * 0.49;
        const rightY = areaY + areaH * 0.14;
        const rightW = areaW * 0.23;
        const rightH = areaH * 0.48;

        const bottomX = areaX + areaW * 0.03;
        const bottomY = areaY + areaH * 0.76;
        const bottomW = areaW * 0.70;
        const bottomH = areaH * 0.20;

        ctx.save();

        ctx.fillStyle = '#333333';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        function calculateTextLayout(size) {
            ctx.font = `bold ${size}px Arial`;

            const lineHeight = size * 1.15;
            const words = selectedCell.phrase.split(' ');
            const rightLines = [];
            const bottomLines = [];

            let currentLine = '';
            let wordIndex = 0;

            // Primeiro, preencher o espaço à direita
            for (; wordIndex < words.length; wordIndex++) {
                const testLine = currentLine
                    ? currentLine + ' ' + words[wordIndex]
                    : words[wordIndex];

                if (
                    ctx.measureText(testLine).width > rightW &&
                    currentLine !== ''
                ) {
                    rightLines.push(currentLine);
                    currentLine = words[wordIndex];
                } else {
                    currentLine = testLine;
                }

                if (
                    (rightLines.length + 1) * lineHeight > rightH
                ) {
                    break;
                }
            }

            if (currentLine && wordIndex === words.length) {
                rightLines.push(currentLine);
                currentLine = '';
            }

            // Depois, continuar abaixo da imagem
            if (currentLine) {
                words.splice(
                    wordIndex,
                    0,
                    ...currentLine.split(' ')
                );
                wordIndex -= currentLine.split(' ').length;
            }

            currentLine = '';

            for (; wordIndex < words.length; wordIndex++) {
                const testLine = currentLine
                    ? currentLine + ' ' + words[wordIndex]
                    : words[wordIndex];

                if (
                    ctx.measureText(testLine).width > bottomW &&
                    currentLine !== ''
                ) {
                    bottomLines.push(currentLine);
                    currentLine = words[wordIndex];
                } else {
                    currentLine = testLine;
                }
            }

            if (currentLine) {
                bottomLines.push(currentLine);
            }

            return {
                fits:
                    rightLines.length * lineHeight <= rightH &&
                    bottomLines.length * lineHeight <= bottomH,
                rightLines,
                bottomLines
            };
        }

        let fontSize = areaH * 0.075;
        let layout;

        do {
            layout = calculateTextLayout(fontSize);

            if (layout.fits || fontSize <= 10) {
                break;
            }

            fontSize -= 0.5;

        } while (fontSize >= 10);

        ctx.font = `bold ${fontSize}px Arial`;

        let currentY = rightY;

        for (const line of layout.rightLines) {
            ctx.fillText(line, rightX, currentY, rightW);
            currentY += fontSize * 1.15;
        }

        currentY = bottomY;

        for (const line of layout.bottomLines) {
            ctx.fillText(line, bottomX, currentY, bottomW);
            currentY += fontSize * 1.15;
        }

        ctx.restore();
