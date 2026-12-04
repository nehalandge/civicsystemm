import mongoose from 'mongoose';
import { app } from './app.js';
import { config } from './config.js';

mongoose.set('strictQuery', true);
await mongoose.connect(config.mongoUri);
const server = app.listen(config.port, () => console.log(JSON.stringify({ level: 'info', event: 'server_started', port: config.port })));
const shutdown = async () => { server.close(); await mongoose.disconnect(); process.exit(0); };
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
