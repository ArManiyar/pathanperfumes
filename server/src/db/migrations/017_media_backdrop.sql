-- Photos the admin panel has put on the shop's backdrop. The website shows these edge to edge on the matching stone panel.
ALTER TABLE media ADD COLUMN backdrop TINYINT(1) NOT NULL DEFAULT 0;
