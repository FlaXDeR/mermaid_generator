import { DIAGRAM_TYPES, type DiagramType } from './types.js';

// limiti di validazione
const MAX_CHARS = 50000;
const MAX_FILES = 5;
const MIN_LINES = 3;
const ALLOWED_EXTENSIONS = [
    '.ts', '.tsx', '.js', '.jsx', '.py', '.java',
    '.go', '.rs', '.cs', '.cpp', '.c', '.rb', '.php', '.swift', '.kt'
];

interface FileInput {
    name: string;
    content: string;
}

interface ValidationError {
    valid: false;
    message: string;
}

interface ValidationSuccess {
    valid: true;
    combinedCode: string;
    diagramType: DiagramType;
}

function fail(message: string): ValidationError {
    return { valid: false, message };
}

function isDiagramType(value: unknown): value is DiagramType {
    return DIAGRAM_TYPES.some(type => type === value);
}

function isFileInput(value: unknown): value is FileInput {
    return (
        typeof value === 'object' && value !== null &&
        'name' in value && typeof value.name === 'string' &&
        'content' in value && typeof value.content === 'string'
    );
}

// esclude righe vuote e commenti
function countMeaningfulLines(source: string): number {
    return source
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0 && !line.startsWith('//') && !line.startsWith('#'))
        .length;
}

// il body arriva dal client: nessun campo è garantito
export function validateInput(body: unknown): ValidationError | ValidationSuccess {
    if (typeof body !== 'object' || body === null) {
        return fail('Richiesta non valida.');
    }

    const { code, files, diagramType = 'class' } = body as Record<string, unknown>;

    if (!isDiagramType(diagramType)) {
        return fail('Tipo di diagramma non supportato.');
    }
    if (code !== undefined && typeof code !== 'string') {
        return fail('Il campo "code" deve essere una stringa.');
    }
    if (files !== undefined && !(Array.isArray(files) && files.every(isFileInput))) {
        return fail('Il campo "files" deve essere un elenco di file con nome e contenuto.');
    }

    let combinedCode: string;

    if (files && files.length > 0) {
        if (files.length > MAX_FILES) {
            return fail(`Puoi caricare al massimo ${MAX_FILES} file.`);
        }

        for (const file of files) {
            const ext = '.' + file.name.split('.').pop()?.toLowerCase();
            if (!ALLOWED_EXTENSIONS.includes(ext)) {
                return fail(`Estensione non supportata: ${file.name}. Usa file sorgente (.ts, .js, .py, .java, .go, ecc.)`);
            }
            if (countMeaningfulLines(file.content) < MIN_LINES) {
                return fail(`Il file "${file.name}" è vuoto o troppo breve per essere analizzato.`);
            }
        }

        combinedCode = files.map(file => `// === ${file.name} ===\n${file.content}\n\n`).join('');
    } else if (code?.trim()) {
        if (countMeaningfulLines(code) < MIN_LINES) {
            return fail(`Il codice inserito è troppo breve per essere analizzato. Inserisci almeno ${MIN_LINES} righe di codice significativo.`);
        }
        combinedCode = code;
    } else {
        return fail('Nessun codice o file ricevuto.');
    }

    if (combinedCode.length > MAX_CHARS) {
        return fail(`Il codice supera il limite di ${MAX_CHARS} caratteri. Riduci la quantità di codice inserita.`);
    }

    return { valid: true, combinedCode, diagramType };
}
