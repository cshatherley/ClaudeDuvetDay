import { store } from '../lib/store.mjs';
import { sweep } from '../../server/api.js';

// Once a minute, end any call that has run past its time.
export default async () => { const n = await sweep({ env: process.env, store }); if (n) console.log(`ended ${n} overrunning calls`); };
export const config = { schedule: '* * * * *' };
