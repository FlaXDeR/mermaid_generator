import express, { type ErrorRequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import { generateDiagram } from './generate.js';
import { validateInput } from './validate.js';

// solo locale: il frontend raggiunge il backend tramite il proxy di Vite
const HOST = '127.0.0.1';

const app = express();

app.disable('x-powered-by');

app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', message: 'Backend attivo' });
});

// ogni generazione consuma credito OpenAI: limita le richieste
const generateLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Troppe richieste. Riprova tra un minuto.' },
});

app.post('/api/generate', generateLimiter, express.json({ limit: '2mb' }), async (req, res) => {
    const validation = validateInput(req.body);
    if (!validation.valid) {
        res.status(400).json({ error: validation.message });
        return;
    }

    try {
        res.json(await generateDiagram(validation.combinedCode, validation.diagramType));
    } catch (err) {
        console.error('Errore generazione:', err instanceof Error ? err.message : 'sconosciuto');
        res.status(500).json({ error: 'Errore durante la generazione del diagramma.' });
    }
});

// evita di esporre gli stack trace al client (es. JSON malformato o body troppo grande)
const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) {
        next(err);
        return;
    }
    const status = typeof err?.status === 'number' ? err.status : 500;
    res.status(status).json({
        error: status < 500 ? 'Richiesta non valida.' : 'Errore interno del server.',
    });
};
app.use(errorHandler);

app.listen(config.port, HOST, () => {
    console.log(`Backend in ascolto su http://localhost:${config.port}`);
});
