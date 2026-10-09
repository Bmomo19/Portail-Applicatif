-- Espace Procédures : procédures internes au format PDF, classées par catégorie.
-- Pas de suivi de lecture. Chaque procédure a une référence unique et un numéro de version ;
-- le remplacement du PDF archive la version précédente dans t_procedure_version.

CREATE TABLE IF NOT EXISTS t_procedure_categorie (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    ordre INT NOT NULL DEFAULT 0,
    dateSaisie DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_procedure_categorie_nom (nom)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS t_procedure (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reference VARCHAR(50) NOT NULL,
    titre VARCHAR(255) NOT NULL,
    description TEXT NULL,
    categorieId INT NOT NULL,
    version VARCHAR(20) NOT NULL DEFAULT '1.0',
    pdfPath VARCHAR(500) NOT NULL,
    isactif TINYINT(1) NOT NULL DEFAULT 1,
    telechargementAutorise TINYINT(1) NOT NULL DEFAULT 1,
    -- Auteur et date du fichier en vigueur (différents de userModif/dateModif, qui suivent aussi les métadonnées)
    userVersion VARCHAR(255) NULL,
    dateVersion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    userSaisie VARCHAR(255) NULL,
    dateSaisie DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    userModif VARCHAR(255) NULL,
    dateModif DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_procedure_reference (reference),
    CONSTRAINT fk_procedure_categorie
        FOREIGN KEY (categorieId) REFERENCES t_procedure_categorie(id) ON DELETE RESTRICT,
    INDEX idx_procedure_categorieId (categorieId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Versions remplacées, consultables par l'admin uniquement
CREATE TABLE IF NOT EXISTS t_procedure_version (
    id INT AUTO_INCREMENT PRIMARY KEY,
    procedureId INT NOT NULL,
    version VARCHAR(20) NOT NULL,
    pdfPath VARCHAR(500) NOT NULL,
    userVersion VARCHAR(255) NULL,
    dateVersion DATETIME NOT NULL,
    dateArchive DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_procedure_version_procedure
        FOREIGN KEY (procedureId) REFERENCES t_procedure(id) ON DELETE CASCADE,
    UNIQUE KEY uq_procedure_version (procedureId, version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
