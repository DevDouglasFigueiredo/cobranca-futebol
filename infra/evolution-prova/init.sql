\getenv password EVOLUTION_DB_PASSWORD
CREATE ROLE evolution LOGIN PASSWORD :'password';
ALTER DATABASE evolution_prova OWNER TO evolution;
