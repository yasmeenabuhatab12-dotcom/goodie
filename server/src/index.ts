import 'dotenv/config';
import { createApp } from './app.js';
import { startExpiryJob } from './jobs/expireCardReservations.js';

const port = Number(process.env.PORT ?? 4000);
createApp().listen(port, () => console.log(`Goodie API on http://localhost:${port}`));
startExpiryJob();
