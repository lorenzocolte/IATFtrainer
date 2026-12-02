# IATF 16949 & VDA — Audit Readiness Trainer

Web App statica modulare per l'allenamento operativo su **IATF 16949:2016**, **VDA 6.3 (Ed. 2023)**, **AIAG-VDA FMEA**, **MSA / Metrologia** e **8D Problem Solving / CSR** in ambito produttivo automotive (pressofusione zama e alluminio, lavorazioni meccaniche CNC, trattamenti superficiali e sala metrologica).

## Struttura del Progetto

```text
├── index.html                   # Interfaccia principale della Web App
├── style.css                    # Foglio di stile responsive
├── engine.js                    # Motore quiz, filtri, LocalStorage ed export verbale IATF 7.2
├── manifest.json                # Configurazione moduli e libreria dati
├── .gitignore                   # Esclusioni di sistema
└── data/
    ├── iatf_sistema.json        # Casi clausole IATF 16949 (6.1.2.3, 8.5.6.1.1, 9.2.2.3)
    ├── vda_6_3.json             # Casi VDA 6.3 (scoring, Poka-Yoke P6.4.2, downgrading A→B)
    ├── aiag_vda_fmea.json       # Casi AIAG-VDA FMEA (Action Priority, PFMEA ↔ Control Plan)
    ├── msa_metrologia.json      # Casi MSA & Tarature (%GRR/ndc, fuori taratura 7.1.5.2.1, Kappa)
    └── problem_solving_8d.json  # Casi 8D & CSR (Contenimento D3, 5-Whys D4, Yokoten D7)
```

## Pubblicazione su GitHub Pages

1. Carica tutti i file e la cartella `data/` nella root del tuo repository GitHub.
2. Vai su **Settings** → **Pages** del repository.
3. Sotto **Build and deployment** → **Source**, seleziona **Deploy from a branch**.
4. Sotto **Branch**, seleziona **`main`** e la cartella **`/ (root)`**, poi clicca **Save**.
5. Dopo circa 1-2 minuti l'app sarà attiva all'indirizzo `https://<tuo-utente>.github.io/<nome-repository>/`.

## Espansione della Libreria Casi

Per aggiungere nuovi quesiti, apri il file JSON corrispondente in `data/` e aggiungi un nuovo oggetto rispettando i campi `id`, `moduleId`, `difficulty` (`Base` | `Standard` | `Avanzato`), `tag`, `clause`, `context`, `text`, `options`, `correctIndex`, `rationaleCorrect` e `rationaleDistractors`.
