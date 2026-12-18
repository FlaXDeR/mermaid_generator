import { useEffect, useRef, useState, type MouseEvent } from 'react';
import mermaid from 'mermaid';
import ReactMarkdown from 'react-markdown';
import type { DiagramType } from '../lib/diagramTypes';
import { downloadDiagramPdf, downloadDocPdf } from '../lib/exportPdf';
import { applyAppTheme } from '../lib/mermaidConfig';
import '../styles/OutputSection.css';

applyAppTheme();

function getTypewriterSpeed(length: number): number {
    if (length < 200) return 30;
    if (length < 800) return 12;
    return 4;
}

// calcola lo zoom ottimale per far entrare il diagramma nel contenitore
function calcAutoZoom(svgString: string, containerW: number, containerH: number): number {
    const mwMatch = svgString.match(/max-width:\s*([\d.]+)px/);
    const svgW = mwMatch ? parseFloat(mwMatch[1]) : null;

    if (svgW && svgW > 0) {
        const vbMatch = svgString.match(/viewBox="[\d.\s-]+ ([\d.]+) ([\d.]+)"/);
        const svgH = vbMatch
            ? svgW * (parseFloat(vbMatch[2]) / parseFloat(vbMatch[1]))
            : svgW;

        const pad = 32;
        const fitZoom = Math.min(
            (containerW - pad) / svgW,
            (containerH - pad) / svgH
        );
        // parte almeno a 2x anche se il diagramma è grande
        return Math.max(2, Math.min(fitZoom * 2.75, 6));
    }

    return 2.25;
}

const DIAGRAM_LABELS: Record<DiagramType, string> = {
    class:     'Class Diagram',
    sequence:  'Sequence Diagram',
    flowchart: 'Flowchart',
    component: 'Component Diagram',
};

const ERROR_MESSAGES: Record<string, string> = {
    ERR_NOT_CODE: 'Il contenuto inserito non è codice sorgente riconoscibile.',
    ERR_WRONG_DIAGRAM: 'Il tipo di diagramma selezionato non è adatto al codice fornito.',
    ERR_TOO_SIMPLE: 'Il codice è troppo semplice per generare un diagramma significativo.',
    ERR_INCOHERENT_FILES: 'I file caricati appartengono a domini diversi e non correlati.',
    ERR_INCOMPLETE_CODE: 'Il codice sembra incompleto o frammentato.',
};

const ZOOM_STEP = 0.4;
const ZOOM_MIN = 1;
const ZOOM_MAX = 6;

interface OutputSectionProps {
    mermaidCode: string;
    docText: string;
    diagramType: DiagramType;
    onReset: () => void;
}

export default function OutputSection({ mermaidCode, docText, diagramType, onReset }: OutputSectionProps) {
    const [displayedCode, setDisplayedCode] = useState<string>('');
    const [typewriterDone, setTypewriterDone] = useState(false);
    const [copied, setCopied] = useState(false);
    const [docCopied, setDocCopied] = useState(false);
    const [diagramSvg, setDiagramSvg] = useState<string>('');
    const [diagramError, setDiagramError] = useState<string>('');
    const [zoom, setZoom] = useState(1);
    const [isHoveringDiagram, setIsHoveringDiagram] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cancelledRef = useRef(false);
    const diagramAreaRef = useRef<HTMLDivElement>(null);

    // true se il backend ha restituito un errore strutturato
    const isError = mermaidCode.trim().startsWith('// ERR_');

    // nasconde il toast di errore di Mermaid
    useEffect(() => {
        const observer = new MutationObserver(() => {
            const toast = document.querySelector('#d2, .error-icon');
            if (toast) (toast as HTMLElement).style.display = 'none';
        });
        observer.observe(document.body, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, []);

    // typewriter
    useEffect(() => {
        let i = 0;
        cancelledRef.current = false;
        const speed = getTypewriterSpeed(mermaidCode.length);

        const tick = () => {
            if (cancelledRef.current) return;
            i++;
            setDisplayedCode(mermaidCode.slice(0, i));
            if (i < mermaidCode.length) {
                timerRef.current = setTimeout(tick, speed);
            } else {
                setTypewriterDone(true);
            }
        };

        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDisplayedCode('');
        setTypewriterDone(false);
        setDiagramSvg('');
        setDiagramError('');
        setZoom(1);
        timerRef.current = setTimeout(tick, speed);

        return () => {
            cancelledRef.current = true;
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [mermaidCode]);

    // rendering Mermaid con zoom automatico basato sulle dimensioni reali del SVG
    useEffect(() => {
        if (!typewriterDone || !mermaidCode) return;

        const render = async () => {
            // il backend segnala gli errori con un commento "// ERR_..."
            if (mermaidCode.trim().startsWith('//')) {
                const errorCode = mermaidCode.trim().match(/^\/\/\s*(ERR_[A-Z_]+)/)?.[1] ?? '';
                setDiagramError(ERROR_MESSAGES[errorCode] ?? 'Errore nella generazione del diagramma.');
                setDiagramSvg('');
                return;
            }

            try {
                await document.fonts.ready;
                await new Promise(resolve => setTimeout(resolve, 100));

                const id = `mermaid-${Date.now()}`;
                const { svg } = await mermaid.render(id, mermaidCode);

                const containerW = diagramAreaRef.current?.clientWidth ?? 600;
                const containerH = diagramAreaRef.current?.clientHeight ?? 536;
                const autoZoom = calcAutoZoom(svg, containerW, containerH);

                setDiagramSvg(svg);
                setZoom(autoZoom);
                setDiagramError('');
            } catch {
                setDiagramError('Impossibile renderizzare il diagramma.');
                setDiagramSvg('');
            }
        };

        render();
    }, [typewriterDone, mermaidCode]);

    const handleZoomIn = (e: MouseEvent) => {
        e.stopPropagation();
        setZoom(z => Math.min(z + ZOOM_STEP, ZOOM_MAX));
    };

    const handleZoomOut = (e: MouseEvent) => {
        e.stopPropagation();
        setZoom(z => Math.max(z - ZOOM_STEP, ZOOM_MIN));
    };

    const handleSkip = (e: MouseEvent) => {
        e.stopPropagation();
        if (typewriterDone) return;
        cancelledRef.current = true;
        if (timerRef.current) clearTimeout(timerRef.current);
        setDisplayedCode(mermaidCode);
        setTypewriterDone(true);
    };

    const handleCopy = (e: MouseEvent) => {
        e.stopPropagation();
        navigator.clipboard.writeText(mermaidCode).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    const handleDownloadMmd = () => {
        const blob = new Blob([mermaidCode], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Code.mmd';
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleDocCopy = () => {
        navigator.clipboard.writeText(docText).then(() => {
            setDocCopied(true);
            setTimeout(() => setDocCopied(false), 2000);
        });
    };

    return (
        <section className="output-section phase-enter">
            <div className="output-grid">

                {/* codice Mermaid */}
                <div className="output-card code-card">
                    <div className="card-header">
                        <span className="card-title">Codice Mermaid</span>
                        <div className="card-actions">
                            {!typewriterDone && (
                                <button className="card-btn skip-btn" onClick={handleSkip}>
                                    ▶▶ Salta
                                </button>
                            )}
                            <button
                                className={`card-btn ${copied ? 'success' : ''}`}
                                onClick={handleCopy}
                            >
                                {copied ? '✓ Copiato' : '⎘ Copia'}
                            </button>
                            {typewriterDone && !isError && (
                                <button className="card-btn" onClick={handleDownloadMmd}>
                                    ↓ Scarica .mmd
                                </button>
                            )}
                        </div>
                    </div>
                    <pre className="code-block">
                        <code>{displayedCode}</code>
                        {!typewriterDone && <span className="cursor">▋</span>}
                    </pre>
                </div>

                {/* diagramma */}
                <div
                    className={`output-card diagram-card ${typewriterDone ? 'visible' : ''}`}
                    onMouseEnter={() => setIsHoveringDiagram(true)}
                    onMouseLeave={() => setIsHoveringDiagram(false)}
                >
                    <div className="card-header">
                        <div className="card-header-left">
                            <span className="card-title">Diagramma UML</span>
                            <span className="diagram-type-badge">
                                {DIAGRAM_LABELS[diagramType]}
                            </span>
                        </div>
                        {!isError && (
                            <button className="card-btn download" onClick={() => downloadDiagramPdf(mermaidCode)}>
                                ↓ Scarica PDF
                            </button>
                        )}
                    </div>

                    <div className="diagram-wrapper">
                        {diagramSvg && (
                            <div className={`zoom-controls ${isHoveringDiagram ? 'visible' : ''}`}>
                                <button className="zoom-btn" onClick={handleZoomIn} title="Zoom in">+</button>
                                <button className="zoom-btn" onClick={handleZoomOut} title="Zoom out">−</button>
                            </div>
                        )}
                        <div className="diagram-area" ref={diagramAreaRef}>
                            {diagramSvg ? (
                                <div
                                    className="diagram-scroll-inner"
                                    style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
                                >
                                    <div
                                        className="diagram-svg"
                                        dangerouslySetInnerHTML={{ __html: diagramSvg }}
                                    />
                                </div>
                            ) : diagramError ? (
                                <p className="diagram-placeholder">{diagramError}</p>
                            ) : (
                                <p className="diagram-placeholder">
                                    {typewriterDone ? 'Rendering...' : 'Il diagramma apparirà qui'}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* documentazione */}
                <div className={`output-card doc-card ${typewriterDone ? 'visible' : ''}`}>
                    <div className="card-header">
                        <span className="card-title doc-title">Documentazione</span>
                        <div className="card-actions">
                            {!isError && (
                                <>
                                    <button
                                        className={`card-btn doc-copy-btn ${docCopied ? 'doc-success' : ''}`}
                                        onClick={handleDocCopy}
                                    >
                                        {docCopied ? '✓ Copiato' : '⎘ Copia'}
                                    </button>
                                    <button className="card-btn download-doc" onClick={() => downloadDocPdf(docText)}>
                                        ↓ Scarica PDF
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                    <div className="doc-body">
                        <ReactMarkdown>{docText}</ReactMarkdown>
                    </div>
                </div>

            </div>

            <div className="output-footer">
                <button className="reset-btn" onClick={onReset}>
                    ← Genera un altro diagramma
                </button>
            </div>
        </section>
    );
}