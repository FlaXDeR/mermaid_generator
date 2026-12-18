import OpenAI from 'openai';
import { config } from './config.js';
import { buildSystemPrompt, ERROR_MESSAGES } from './prompts.js';
import type { DiagramType, GenerateResult } from './types.js';

const client = new OpenAI({ apiKey: config.openaiApiKey });

// post-processing: corregge sintassi Mermaid non valida
function fixMermaidCode(mermaid: string): string {
    let fixed = mermaid;

    if (fixed.trim().startsWith('classDiagram')) {
        // rimuove etichette dalle frecce
        fixed = fixed.replace(/-->\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*[^\n]+/g, '--> $1');
        fixed = fixed.replace(/<\|--\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*[^\n]+/g, '<|-- $1');
        // rimuove generici
        fixed = fixed.replace(/~[^~]+~/g, '');
        // converte attributi "nome: Tipo" → "Tipo nome"
        fixed = fixed.replace(/([+\-#~])(\w+)\s*:\s*([A-Za-z]\w*)\s*$/gm, '$1$3 $2');
        // rimuove colon prima del tipo di ritorno nei metodi
        fixed = fixed.replace(/([+\-#~]\w+)\s*\(([^)]*)\)\s*:\s*(\w+)/g, '$1($2) $3');
    }

    // fix flowchart: virgolette doppie nei label rompono il parser Mermaid
    if (fixed.trim().startsWith('flowchart') || fixed.trim().startsWith('graph')) {
        fixed = fixed.replace(/"/g, "'");
    }

    return fixed;
}

// la risposta del modello non è affidabile: ne verifica la struttura prima dell'uso
function parseModelResponse(raw: string): GenerateResult {
    const cleaned = raw
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

    const parsed: unknown = JSON.parse(cleaned);

    if (
        typeof parsed !== 'object' || parsed === null ||
        !('mermaid' in parsed) || typeof parsed.mermaid !== 'string' ||
        !('doc' in parsed) || typeof parsed.doc !== 'string'
    ) {
        throw new Error('Risposta del modello in un formato inatteso.');
    }

    return { mermaid: parsed.mermaid, doc: parsed.doc };
}

export async function generateDiagram(
    code: string,
    diagramType: DiagramType
): Promise<GenerateResult> {
    const response = await client.chat.completions.create({
        model: 'gpt-4o',
        messages: [
            { role: 'system', content: buildSystemPrompt(diagramType) },
            { role: 'user', content: code },
        ],
        temperature: 0.2,
        max_tokens: 7500,
    }, { timeout: 30000 });

    const result = parseModelResponse(response.choices[0]?.message?.content ?? '');

    // controlla se il modello ha restituito un codice di errore
    const errorCode = result.mermaid.match(/^\/\/\s*(ERR_[A-Z_]+)/)?.[1];
    if (errorCode && ERROR_MESSAGES[errorCode]) {
        return ERROR_MESSAGES[errorCode];
    }

    return { mermaid: fixMermaidCode(result.mermaid), doc: result.doc };
}
