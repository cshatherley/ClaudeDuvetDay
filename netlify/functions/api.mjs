import { store } from '../lib/store.mjs';
import { createApi } from '../../server/api.js';

export default createApi({ env: process.env, store });
export const config = { path: '/api/*' };
