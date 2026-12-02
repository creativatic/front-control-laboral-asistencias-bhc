const devHost =
  typeof window !== 'undefined' && window.location.hostname
    ? window.location.hostname
    : '127.0.0.1';

export const environment = {
  production: false,
  apiBaseUrl: `http://${devHost}:8000/api/v1`,
  verticalApiUrl: `http://${devHost}:8000/api/v1/vertical`,
};
