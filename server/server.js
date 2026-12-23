import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { testConnection } from './db.js';

dotenv.config();

const app = express();
const PORT = process.env.SERVER_PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Rotas de saúde
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Servidor funcionando' });
});

// Rota de teste de conexão com BD
app.get('/api/db-status', async (req, res) => {
  const isConnected = await testConnection();
  res.json({ 
    database: isConnected ? 'Conectado' : 'Desconectado',
    host: process.env.DB_HOST,
    database: process.env.DB_NAME
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
  console.log('📋 Testando conexão com base de dados...');
  testConnection();
});
