-- Référence automatique des procédures : PROC-<direction>-<numéro>, ex. PROC-DSI-001.
-- Compteur par direction, incrémenté atomiquement à chaque création ; un numéro n'est
-- jamais réattribué, même après la suppression d'une procédure.
ALTER TABLE t_procedure_categorie
    ADD COLUMN dernierNumero INT NOT NULL DEFAULT 0 AFTER ordre;
