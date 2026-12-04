# Appalti Dussmann · Consultazione riservata

Accesso con nome e PIN personale. Donato Perrone, Sergio Cesano e Sara La Cordara consultano solo N157 Unisalento. Giovanni Piccione consulta N157, N153 Corte d’Appello Lecce e N148 ENAV Brindisi. N153 dispone della consultazione riservata dei documenti caricati; N148 ENAV dispone della stessa consultazione e gestione dei POA mensili.

Il sito statico contiene soltanto interfaccia e codice. Nessun documento, dato operativo, PIN o hash dei PIN deve essere pubblicato nel repository, neppure nella cronologia Git.

## Servizio

Supabase `Magazzini Dussmann Push`, con schema isolato `n157_private`, bucket privato `appalti-riservati` ed Edge Function `appalti-access`. Nessuna modifica alle tabelle o alle funzioni delle altre app.

La funzione verifica ogni sessione e il CDC sul server prima di generare un URL documento valido per 120 secondi. Le sessioni durano 12 ore e vengono revocate all'uscita o al ripristino del PIN. Cinque PIN errati bloccano l'utente per 15 minuti; il servizio limita anche i tentativi per indirizzo IP. I PIN sono conservati come hash bcrypt, devono contenere da 8 a 12 cifre e vanno cambiati al primo accesso. Il cambio PIN revoca le altre sessioni dell'utente.

`schema.sql` documenta lo schema iniziale, già applicato: non eseguirlo nuovamente su un database esistente. `backend.ts` è la funzione distribuita, con autenticazione propria e `verify_jwt=false`. La chiave service role è letta esclusivamente dall'ambiente server. La funzione SQL ha privilegi EXECUTE soltanto per service_role; le tabelle private non sono accessibili a anon/authenticated.

## Gestione

Da **Account**, ogni utente può cambiare il proprio PIN. Giovanni può generare un nuovo PIN temporaneo per Donato o Sergio, revocandone le sessioni. I nuovi documenti richiedono un upload nel bucket privato e una voce nella tabella `assets`; non vanno aggiunti a GitHub.

## Verifica

`node --check access.js` e `node --check boot.js` verificano la sintassi. `python3 check_source.py` controlla che non vengano inclusi file riservati o collegamenti pubblici ai documenti. Le verifiche d'integrazione sul server includono login dei tre utenti, obbligo di cambio PIN, autorizzazioni per CDC, sessioni non valide, download dei dati protetti, blocco dei tentativi e revoca delle sessioni.

L’interfaccia operativa con i riferimenti di appalto è conservata come `N157/app.js` nel bucket privato, per evitare di pubblicare anche i valori presenti nel codice originario. Il sito pubblico carica solo `access.js`, `boot.js` e `style.css` prima del login.

## POA mensili

La sezione POA mensili consente a tutti gli utenti abilitati al rispettivo CDC (N157, N153 o N148) di caricare fino a 12 file Excel (.xlsx/.xls), con anteprima e conferma. Mese/anno, sede, area, servizio, frequenza e giorni vengono letti sul server. L’associazione delle attività usa chiavi canoniche e alias ricavati dal POA originale e dalle fonti del piano; descrizioni sconosciute vengono bloccate. Nessuna associazione approssimativa. Il calendario assente non viene copiato da dicembre.

Le importazioni di un lotto vengono applicate insieme in una transazione. Una revisione impedisce aggiornamenti concorrenti silenziosi. I file identici sono rifiutati; le sovrapposizioni con dati differenti richiedono la spunta di sostituzione. Gli originali rimangono nel bucket privato, e la cronologia dei file rimane disponibile. Le righe omesse da un file aggiuntivo non cancellano altre attività del mese. Tutti gli utenti abilitati al rispettivo CDC (N157, N153 o N148) possono consultare i mesi e scaricare i POA; tutti gli utenti abilitati al rispettivo CDC (N157, N153 o N148) possono importarli. Nessun PIN è modificato.

`poa-schema.sql` è la migrazione additiva già applicata, da non rieseguire. Il deployment privato della Edge Function comprende anche `operational.js` (codice operativo riservato) e `xlsx.mjs` SheetJS CE 0.20.3, prelevato da https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs. Questi file non vengono pubblicati nel repository del sito. La dipendenza è inclusa nel bundle server e non caricata dal dispositivo durante l’importazione.

Test parser: `node test-poa.mjs file:///absolute/path/xlsx.mjs /private/path/poa.xlsx /private/path/data.json`. Verifica baseline reale, gennaio/febbraio, date non valide, dati assenti, descrizioni sconosciute e limiti. I dati dei test non vengono distribuiti nel repository.

L’articolazione su 5 o 6 giorni viene letta dalle indicazioni esplicite delle attività giornaliere del POA. In loro assenza si mantiene quella documentata dal PDA, indicando la fonte. Non viene dedotta dai soli sabati presenti nel calendario. Ogni edificio mostra il riepilogo delle sue attività; per articolazioni diverse tra zone viene mostrata la combinazione 5 e 6. Le attività periodiche mantengono le proprie frequenze.

## Allineamento dei CDC

N153 utilizza gli stessi componenti grafici, nomi delle zone e descrizioni generali di N157. Quantità, date, frequenze, calendari e prestazioni provengono dai propri documenti. Le attività base e programmabili equivalenti sono riunite per zona e sede, conservando ciascuna frequenza, calendario e fonte. Il raggruppamento non somma le frequenze né duplica le quantità.

La gestione dei POA mensili è isolata per CDC nel servizio, nell'archivio e nella revisione delle importazioni. `poa-cdc-migration.sql` documenta la migrazione già applicata. Il bundle server comprende anche `n153-poa.mjs` e `activity-catalog.mjs`. Le righe ripetute della stessa prestazione N153 sono conservate come varianti; i giorni non sono eliminati. Il codice normalizza le etichette esplicite delle aree esterne indipendentemente da maiuscole e minuscole.

Il presidio mostra le quantità documentate e le medie settimanali e giornaliere, con fonte e criterio di calcolo. In assenza del calendario mensile la media giornaliera resta indisponibile. Il file originale nella sezione Documenti mantiene il proprio mese; gli Excel importati si trovano nell'archivio POA mensili. Per completare le quantità dei materiali di N153 serve il prospetto specifico: i valori di un altro appalto non vengono copiati.

## ENAV

N148 usa il renderer condiviso con N153 e lo stesso sistema grafico di N157. Il parser conserva i codici immobile con più segmenti e le indicazioni esplicite su sette giorni, comprese le frequenze di più passaggi giornalieri. I servizi esclusi dalla consultazione pulizie restano negli originali, senza essere riclassificati come pulizia.

Le revisioni del PDA e le quantità equivalenti rimangono nella fonte. Nella scheda unificata ENAV le quantità di calcolo comprendono le variazioni e sono distinte dalle superfici fisiche. Il presidio è identificato dal proprio codice, senza confonderlo con altre attività misurate a ore; in assenza di date nel POA non viene inventato un calendario. Materiali privi del prospetto restano da integrare.

Documenti e dati ENAV risiedono soltanto nel bucket privato. Accesso e importazione richiedono l'autorizzazione N148 già attribuita all'utente. Nessun permesso di un altro utente viene ampliato automaticamente.
