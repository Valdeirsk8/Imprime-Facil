// API pública da feature (somente domínio e aplicação — sem adaptadores de plataforma).
export { KeepAppUpdated, BUSY_MESSAGE } from './application/KeepAppUpdated.js';
export { DEFAULT_UPDATE_POLICY } from './domain/UpdatePolicy.js';
export { nextUpdateStatus, canCheckForUpdates } from './domain/UpdateStatus.js';
export { resolveUpdaterAvailability } from './domain/UpdaterAvailability.js';
