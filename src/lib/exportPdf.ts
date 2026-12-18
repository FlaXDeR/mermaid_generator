import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import mermaid from 'mermaid';
import { applyAppTheme, applyPdfTheme } from './mermaidConfig';

export async function downloadDiagramPdf(mermaidCode: string): Promise<void> {
    let container: HTMLDivElement | null = null;

    try {
        applyPdfTheme();
        const { svg } = await mermaid.render(`pdf-${Date.now()}`, mermaidCode);

        // contenitore fuori schermo da convertire in immagine
        container = document.createElement('div');
        container.style.cssText =
            'position:fixed;left:-9999px;top:0;padding:60px;background:#ffffff;display:inline-block;';
        container.innerHTML = svg;
        document.body.appendChild(container);

        const canvas = await html2canvas(container, {
            backgroundColor: '#ffffff',
            scale: 5,
            useCORS: true,
        });

        const pdf = new jsPDF({
            orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
            unit: 'mm',
            format: 'a4',
        });

        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const margin = 15;
        const maxW = pageW - margin * 2;
        const maxH = pageH - margin * 2;
        const ratio = canvas.width / canvas.height;
        let imgW = maxW;
        let imgH = imgW / ratio;
        if (imgH > maxH) { imgH = maxH; imgW = imgH * ratio; }

        // centra il diagramma nella pagina
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageW - imgW) / 2, (pageH - imgH) / 2, imgW, imgH);
        pdf.save('Diagram.pdf');
    } finally {
        // ripristina sempre il tema dell'interfaccia
        applyAppTheme();
        container?.remove();
    }
}

export function downloadDocPdf(docText: string): void {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 20;
    const maxW = pageW - margin * 2;
    const lineH = 6.5;
    let y = margin;

    const newPageIfNeeded = (needed: number) => {
        if (y + needed > pageH - margin) {
            pdf.addPage();
            y = margin;
        }
    };

    const lines = docText.split('\n');

    for (const line of lines) {
        if (line.startsWith('## ')) {
            newPageIfNeeded(12);
            y += 4;
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(13);
            pdf.setTextColor(30, 30, 30);
            pdf.text(line.replace('## ', ''), margin, y);
            y += lineH + 2;
        } else if (line.startsWith('- ') || line.startsWith('* ')) {
            const raw = line.replace(/^[-*] /, '').replace(/\*\*(.+?)\*\*/g, '$1');
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(11);
            pdf.setTextColor(60, 60, 60);
            const wrapped = pdf.splitTextToSize('• ' + raw, maxW - 6);
            newPageIfNeeded(wrapped.length * lineH);
            pdf.text(wrapped, margin + 6, y);
            y += wrapped.length * lineH + 1;
        } else if (line.trim()) {
            const raw = line.replace(/\*\*(.+?)\*\*/g, '$1');
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(11);
            pdf.setTextColor(60, 60, 60);
            const wrapped = pdf.splitTextToSize(raw, maxW);
            newPageIfNeeded(wrapped.length * lineH);
            pdf.text(wrapped, margin, y);
            y += wrapped.length * lineH + 1;
        } else {
            y += lineH / 2;
        }
    }

    pdf.save('Documentation.pdf');
}
