import { store } from '../lib/store.mjs';
import { createTrial } from '../../server/trial.js';

export default createTrial({ env: process.env, store });
export const config = { path: '/trial-api/*' };
