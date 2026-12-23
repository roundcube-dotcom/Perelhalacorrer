SET FOREIGN_KEY_CHECKS = 0;

DELETE FROM familias_membros;
ALTER TABLE familias_membros AUTO_INCREMENT = 1;

DELETE FROM relacionamentos;
ALTER TABLE relacionamentos AUTO_INCREMENT = 1;

DELETE FROM sugestoes_duplicados;
ALTER TABLE sugestoes_duplicados AUTO_INCREMENT = 1;

DELETE FROM familias;
ALTER TABLE familias AUTO_INCREMENT = 1;

DELETE FROM pessoas;
ALTER TABLE pessoas AUTO_INCREMENT = 1;

SET FOREIGN_KEY_CHECKS = 1;
