# `src/core` – Fachkern

Welt, Sensoren, Aktionen, Automatenmodell und -befehle, Validierung, Diagnosen, Grenzen (PD-007), kanonische Serialisierung (ADR-020). Rein und deterministisch: keine Imports außer `core/`, keine DOM-/Node-/Framework-APIs, keine Zeit, kein Zufall (ADR-002, ADR-019). Wird mit `tsconfig.core.json` ohne DOM-Typen geprüft. Umsetzung ab M1 (Weltregeln) und M2 (Automaten).
