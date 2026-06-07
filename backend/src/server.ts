import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';

import authRoutes from './routes/auth';
import petRoutes from './routes/pets';
import breedingRoutes from './routes/breeding';
import consultationRoutes from './routes/consultations';
import serviceRoutes from './routes/services';
import transactionRoutes from './routes/transactions';
import insuranceRoutes from './routes/insurance';
import notificationRoutes from './routes/notifications';
import adminRoutes from './routes/admin';
import { startCronJobs } from './utils/cronJobs';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: 'http://localhost:5173' },
});

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/pets', petRoutes);
app.use('/api/breeding', breedingRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/insurance', insuranceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

io.on('connection', (socket) => {
  console.log('用户连接:', socket.id);

  socket.on('join', (userId: number) => {
    socket.join(`user:${userId}`);
  });

  socket.on('disconnect', () => {
    console.log('用户断开连接:', socket.id);
  });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`宠物管理平台后端服务运行在端口 ${PORT}`);
  startCronJobs();
});
