export const DIAGRAM_TYPES = ['class', 'sequence', 'flowchart', 'component'] as const;

export type DiagramType = (typeof DIAGRAM_TYPES)[number];

export interface GenerateResult {
    mermaid: string;
    doc: string;
}
