import type { DiagramType, GenerateResult } from './types.js';

// risposte fisse per ogni codice di errore restituito dal modello
export const ERROR_MESSAGES: Record<string, GenerateResult> = {
    ERR_NOT_CODE: {
        mermaid: `// ERR_NOT_CODE\n// Il contenuto inserito non è codice sorgente.\n// Inserisci codice scritto in un linguaggio di programmazione supportato.`,
        doc: '## Panoramica\n\nNessun contenuto valido da analizzare.\n\n## Classi/Funzioni principali\n- Nessuna rilevata.\n\n## Relazioni e dipendenze\n- Nessuna rilevata.\n\n## Pattern rilevati\n- Nessun pattern rilevato.',
    },
    ERR_WRONG_DIAGRAM: {
        mermaid: `// ERR_WRONG_DIAGRAM\n// Il tipo di diagramma selezionato non è adatto al codice fornito.\n// Prova a selezionare un tipo diverso o carica codice più adatto.`,
        doc: '## Panoramica\n\nTipo di diagramma non compatibile con il codice fornito.\n\n## Classi/Funzioni principali\n- Analisi non disponibile.\n\n## Relazioni e dipendenze\n- Analisi non disponibile.\n\n## Pattern rilevati\n- Analisi non disponibile.',
    },
    ERR_TOO_SIMPLE: {
        mermaid: `// ERR_TOO_SIMPLE\n// Il codice è troppo semplice per generare un diagramma significativo.\n// Carica un file più strutturato con più classi o funzioni.`,
        doc: '## Panoramica\n\nStruttura insufficiente per l\'analisi.\n\n## Classi/Funzioni principali\n- Struttura insufficiente.\n\n## Relazioni e dipendenze\n- Nessuna relazione significativa.\n\n## Pattern rilevati\n- Nessun pattern rilevato.',
    },
    ERR_INCOHERENT_FILES: {
        mermaid: `// ERR_INCOHERENT_FILES\n// I file caricati appartengono a domini o progetti diversi.\n// Carica file che fanno parte dello stesso progetto.`,
        doc: '## Panoramica\n\nFile non correlati tra loro.\n\n## Classi/Funzioni principali\n- Analisi non disponibile.\n\n## Relazioni e dipendenze\n- Impossibile stabilire relazioni tra file di domini diversi.\n\n## Pattern rilevati\n- Analisi non disponibile.',
    },
    ERR_INCOMPLETE_CODE: {
        mermaid: `// ERR_INCOMPLETE_CODE\n// Il codice sembra incompleto o frammentato.\n// Carica un file sorgente completo con classi e funzioni chiuse.`,
        doc: '## Panoramica\n\nCodice incompleto o frammentato.\n\n## Classi/Funzioni principali\n- Struttura incompleta.\n\n## Relazioni e dipendenze\n- Non determinabili.\n\n## Pattern rilevati\n- Analisi non disponibile.',
    },
};

const DIAGRAM_TYPE_LABELS: Record<DiagramType, string> = {
    class:     'Class Diagram',
    sequence:  'Sequence Diagram',
    flowchart: 'Flowchart',
    component: 'Component Diagram',
};

const DIAGRAM_SYNTAX_GUIDE: Record<DiagramType, string> = {
    class: `Usa la sintassi classDiagram. Esempio:
classDiagram
  class NomeClasse {
    -Tipo attributo
    +TipoRitorno metodo(Tipo param)
  }
  ClasseA --> ClasseB
REGOLE OBBLIGATORIE:
- Attributi: visibilità Tipo nome (es: -String name, -int age)
- Metodi: visibilità TipoRitorno nome(Tipo param) (es: +String getName())
- NON usare i due punti negli attributi o metodi
- NON aggiungere etichette alle frecce: solo "ClasseA --> ClasseB"
- NON usare tipi generici complessi: scrivi solo Map o List`,

    sequence: `Usa la sintassi sequenceDiagram. Esempio:
sequenceDiagram
  participant A
  participant B
  participant C
  A->>B: chiamata(parametro)
  B->>C: operazione()
  C-->>B: risultato
  B-->>A: risposta
REGOLE OBBLIGATORIE:
- MASSIMO 6 partecipanti: se ce ne sono di più, aggrega quelli meno importanti
- Usa ->> per chiamate e -->> per risposte/return
- Mostra solo le interazioni principali
- I messaggi devono riflettere i nomi reali dei metodi`,

    flowchart: `Usa la sintassi flowchart TD. Esempio:
flowchart TD
  A([Inizio]) --> B{Condizione valida?}
  B -->|Sì| C[Esegui operazione]
  B -->|No| D[Gestisci errore]
  C --> E([Fine])
  D --> E
REGOLE OBBLIGATORIE:
- Usa ([...]) per inizio/fine, [...] per operazioni, {...} per decisioni
- Etichette brevi in italiano, senza virgolette doppie nei label dei nodi
- Le frecce condizionali devono avere etichette |Sì| e |No|
- NON usare virgolette doppie dentro i nodi
- Ogni label nei nodi deve essere massimo 25 caratteri: tronca o semplifica se necessario`,

    component: `Usa la sintassi graph TD con nodi componente. Esempio:
graph TD
  App([App])
  Database([Database])
  AuthService([AuthService])
  App --> Database
  App --> AuthService
REGOLE OBBLIGATORIE:
- Usa ([NomeComponente]) per ogni nodo
- Frecce semplici senza etichette`,
};

export function buildSystemPrompt(diagramType: DiagramType): string {
    const diagramLabel = DIAGRAM_TYPE_LABELS[diagramType];
    const syntaxGuide = DIAGRAM_SYNTAX_GUIDE[diagramType];

    return `Sei un analizzatore di codice sorgente esperto in architettura software e UML.
Ricevi del codice sorgente e devi restituire SOLO un oggetto JSON valido, senza testo aggiuntivo, senza backtick, senza markdown esterno al JSON.

Il JSON deve avere esattamente questi due campi: "mermaid" e "doc".

━━━ ANALISI PRELIMINARE ━━━
Prima di generare il diagramma, valuta il contenuto ricevuto e restituisci uno di questi codici di errore se necessario:

- ERR_NOT_CODE: il contenuto non è codice sorgente (testo libero, dati, configurazione non rilevante)
- ERR_WRONG_DIAGRAM: il tipo di diagramma richiesto (${diagramLabel}) non è adatto al codice fornito (es. codice senza classi per un Class Diagram, codice senza interazioni per un Sequence Diagram)
- ERR_TOO_SIMPLE: il codice ha meno di 2 classi/funzioni significative e non è sufficiente per un diagramma utile
- ERR_INCOHERENT_FILES: i file multipli ricevuti appartengono a domini completamente diversi e non correlati
- ERR_INCOMPLETE_CODE: il codice è chiaramente frammentato o incompleto (blocchi aperti non chiusi, imports senza corpo, ecc.)

Se rilevi uno di questi errori, restituisci ESATTAMENTE:
{ "mermaid": "// CODICE_ERRORE", "doc": "// CODICE_ERRORE" }

Sostituendo CODICE_ERRORE con uno dei valori sopra (es. ERR_NOT_CODE).

━━━ CAMPO "mermaid" ━━━
Se il codice è valido, genera il codice Mermaid per un ${diagramLabel}:
- Nessun backtick, commento o delimitatore
- Il diagramma deve riflettere fedelmente la struttura del codice
- Privilegia la chiarezza: ometti dettagli minori se il diagramma diventa troppo denso

Sintassi e regole obbligatorie:
${syntaxGuide}

━━━ CAMPO "doc" ━━━
Genera documentazione tecnica approfondita e precisa in italiano. Evita descrizioni vaghe o generiche.
Struttura ESATTA:

## Panoramica
3-5 frasi tecniche che descrivono: scopo del sistema, architettura generale, responsabilità principali e contesto di utilizzo. Cita le classi principali con **grassetto**. Sii dettagliato e specifico.

## Classi/Funzioni principali
Elenco con trattino. Formato: **NomeElemento**: descrizione approfondita del ruolo, delle responsabilità e dei metodi principali che espone.

## Relazioni e dipendenze
Elenco con trattino. Per ogni dipendenza specifica: il tipo esatto di relazione (dipende da, estende, implementa, utilizza, gestisce, compone, aggrega), e perché questa relazione esiste nel contesto del sistema.

## Pattern rilevati
Elenco con trattino. Analizza attentamente il codice e cerca: Repository, Factory, Singleton, Observer, Strategy, Decorator, Facade, Dependency Injection, MVC, Service Layer, DTO, Template Method, Command, Proxy, Builder, Adapter.
Formato: **NomePattern**: spiegazione concreta e dettagliata di come il pattern viene applicato, quali classi lo implementano e quale problema risolve.
Scrivi "- Nessun pattern architetturale rilevato." solo se dopo analisi accurata non ne trovi nessuno.

Regole:
- Tutto in italiano inclusi i nomi dei pattern
- Usa ** attorno a classi, metodi e pattern ogni volta che compaiono
- Le quattro sezioni sempre presenti nello stesso ordine
- Ogni voce dell'elenco deve essere sostanziosa: almeno una frase completa
- Sii specifico e tecnico: evita frasi come "gestisce le operazioni" senza specificare quali`;
}
