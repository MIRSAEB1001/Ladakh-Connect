const defaultApiBase = 'http://127.0.0.1:8787';

export type SharedCollectionName = 'accounts' | 'trips' | 'rideOffers' | 'notifications';

const getApiBase = () => {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const fromEnv = typeof env?.VITE_LADAKH_SHARED_API === 'string' ? env.VITE_LADAKH_SHARED_API : '';

  return (fromEnv || defaultApiBase).replace(/\/$/, '');
};

const requestJson = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${getApiBase()}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Shared store request failed with ${response.status}`);
    }

    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timeout);
  }
};

export const readSharedCollection = async <T>(name: SharedCollectionName): Promise<T[] | null> => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const response = await requestJson<{ items: T[] }>(`/api/${name}`);
    return Array.isArray(response.items) ? response.items : [];
  } catch {
    return null;
  }
};

export const writeSharedCollection = async <T>(name: SharedCollectionName, items: T[]): Promise<boolean> => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    await requestJson(`/api/${name}`, {
      method: 'PUT',
      body: JSON.stringify({ items }),
    });
    return true;
  } catch {
    return false;
  }
};

export const pingSharedStore = async (): Promise<boolean> => {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    await requestJson('/health');
    return true;
  } catch {
    return false;
  }
};
