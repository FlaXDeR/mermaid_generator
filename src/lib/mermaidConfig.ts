import mermaid, { type MermaidConfig } from 'mermaid';

const BASE_CONFIG: MermaidConfig = {
    startOnLoad: false,
    securityLevel: 'strict', // il codice Mermaid è generato dal modello: va sanificato
    theme: 'base',
    fontFamily: 'monospace',
};

const BASE_COLORS = {
    primaryColor: '#1a1640',
    primaryTextColor: '#e8ecf0',
    primaryBorderColor: '#4a3fa0',
    secondaryColor: '#0d1e35',
    tertiaryColor: '#161b25',
};

// tema scuro usato nell'interfaccia
export function applyAppTheme() {
    mermaid.initialize({
        ...BASE_CONFIG,
        darkMode: true,
        themeVariables: {
            ...BASE_COLORS,
            background: 'transparent',
            lineColor: '#6b7a90',
        },
    });
}

// tema per l'export PDF: linee e testi leggibili su sfondo bianco
export function applyPdfTheme() {
    mermaid.initialize({
        ...BASE_CONFIG,
        themeVariables: {
            ...BASE_COLORS,
            lineColor: '#555555',
            actorLineColor: '#555555',
            signalColor: '#555555',
            signalTextColor: '#333333',
            labelTextColor: '#333333',
        },
    });
}
