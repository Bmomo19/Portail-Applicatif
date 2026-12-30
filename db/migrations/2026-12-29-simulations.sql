-- Simulateur d'intérêt : une ligne par simulation d'épargne validée, à des fins statistiques.
-- Anonyme : aucune donnée personnelle. Les totaux sont recalculés par le serveur.
CREATE TABLE t_simulation_epargne (
    id INT AUTO_INCREMENT PRIMARY KEY,
    produitId VARCHAR(50) NOT NULL,           -- id du type dans PRODUITS_EPARGNE, ex. 'epargne-retraite'
    modeVersement ENUM('unique', 'mensuel', 'mixte') NOT NULL,
    versementInitial BIGINT NOT NULL,         -- FCFA, 0 si versement mensuel seul
    versementMensuel BIGINT NOT NULL,         -- FCFA, 0 si versement en une fois
    tauxAnnuel DECIMAL(5, 2) NOT NULL,        -- en %
    dureeMois SMALLINT NOT NULL,
    modeInteret ENUM('simple', 'compose') NOT NULL,
    totalVerse BIGINT NOT NULL,
    totalInterets BIGINT NOT NULL,
    capitalFinal BIGINT NOT NULL,
    dateSimulation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_simulation_produit_date (produitId, dateSimulation)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
