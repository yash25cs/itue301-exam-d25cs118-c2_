// utils/cache.js
// One shared in-memory cache for the whole server process (node-cache).
// stdTTL: 60 means every entry is automatically removed 60 seconds after it is stored.
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

// The key under which the full doctor list is cached.
const DOCTORS_CACHE_KEY = 'doctors:all';

module.exports = { cache, DOCTORS_CACHE_KEY };
