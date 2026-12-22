-- Avisos (comunicados com imagem) exibidos aos usuários ao acessar o suporte.
-- Execute este script manualmente no banco antes de usar a funcionalidade.
-- Enquanto as tabelas não existirem, o sistema simplesmente não exibe avisos.

CREATE TABLE IF NOT EXISTS avisos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(150) NOT NULL,
  imagem VARCHAR(255) NOT NULL,
  data_inicio DATETIME NULL,          -- NULL = exibir a partir de agora
  data_fim DATETIME NULL,             -- NULL = indeterminado
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_por INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL,
  INDEX idx_avisos_periodo (ativo, data_inicio, data_fim)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Registro de "não visualizar novamente" por usuário
CREATE TABLE IF NOT EXISTS avisos_dispensados (
  aviso_id INT NOT NULL,
  usuario_id INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (aviso_id, usuario_id),
  INDEX idx_avisos_dispensados_usuario (usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Primeiro aviso: recesso de fim de ano (24/12/2026 a 03/01/2027)
INSERT INTO avisos (titulo, imagem, data_inicio, data_fim, ativo)
SELECT 'Recesso de fim de ano 2026', '/notices/recesso.jpeg', NOW(), '2027-01-04 00:00:00', 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM avisos WHERE imagem = '/notices/recesso.jpeg');
