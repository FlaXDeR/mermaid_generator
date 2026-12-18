import dotenv from 'dotenv';
import path from 'path';

// gli script npm vengono eseguiti dalla root del progetto
dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env'), quiet: true });

const openaiApiKey = process.env.OPENAI_API_KEY;

if (!openaiApiKey) {
    console.error('OPENAI_API_KEY mancante: copia backend/.env.example in backend/.env e inserisci la tua chiave.');
    process.exit(1);
}

export const config = {
    openaiApiKey,
    port: Number(process.env.PORT) || 3000,
};
