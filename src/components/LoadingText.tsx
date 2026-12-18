import { useEffect, useState } from 'react';

const LOADING_PHASES = [
    { symbol: '⬡', text: 'Analizzando il codice' },
    { symbol: '⬢', text: 'Identificando le strutture' },
    { symbol: '◈', text: 'Costruendo il diagramma' },
    { symbol: '✦', text: "Finalizzando l'output" },
];

export default function LoadingText() {
    const [index, setIndex] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setIndex(i => (i + 1) % LOADING_PHASES.length);
        }, 1400);
        return () => clearInterval(interval);
    }, []);

    const { symbol, text } = LOADING_PHASES[index];

    return (
        <p className="loading-phase-text">
            <span className="loading-symbol">{symbol}</span>
            {text}
        </p>
    );
}