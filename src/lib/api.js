const resolveApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  if (typeof window === 'undefined') {
    return '';
  }

  const { protocol, hostname, port } = window.location;
  const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';

  // In local dev/preview/static serving, route API requests straight to Flask.
  if (protocol === 'file:' || (isLocalHost && port && port !== '5000')) {
    return 'http://127.0.0.1:5000';
  }

  return '';
};

export const API_BASE_URL = resolveApiBaseUrl();

export const apiUrl = (path) => `${API_BASE_URL}${path}`;
