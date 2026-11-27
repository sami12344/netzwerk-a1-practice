// Vercel serverless entry: every /api/* request is rewritten here (see vercel.json).
// Static files in public/ are served by Vercel's CDN.
import { createApp } from '../server/server.js';

const app = await createApp();
export default app;
