-- Un visiteur (email) = une seule ligne de visionnage par campagne, garanti par la base.
-- 1) Fusion des doublons existants (créés avant la migration nbVue ou par des envois concurrents) :
--    la ligne la plus ancienne conserve le total des vues et la date du dernier visionnage.
UPDATE t_campagne_view v
JOIN (
    SELECT MIN(id) AS keepId, SUM(nbVue) AS total, MAX(dateView) AS lastView
    FROM t_campagne_view
    GROUP BY videoId, LOWER(email)
    HAVING COUNT(*) > 1
) d ON v.id = d.keepId
SET v.nbVue = d.total, v.dateView = d.lastView;

DELETE v
FROM t_campagne_view v
JOIN t_campagne_view k
    ON k.videoId = v.videoId AND LOWER(k.email) = LOWER(v.email) AND k.id < v.id;

-- 2) Emails normalisés en minuscules (comme le fait désormais l'API)
UPDATE t_campagne_view SET email = LOWER(email);

-- 3) Contrainte d'unicité : permet l'upsert atomique INSERT ... ON DUPLICATE KEY UPDATE
ALTER TABLE t_campagne_view
    ADD UNIQUE KEY uq_campagne_view_video_email (videoId, email);

-- 4) La ligne est créée à l'envoi du formulaire, la vue n'est comptée qu'au lancement de la lecture
ALTER TABLE t_campagne_view
    MODIFY nbVue INT NOT NULL DEFAULT 0;
