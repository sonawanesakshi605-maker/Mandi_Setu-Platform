import React, { createContext, useContext, useEffect, useState } from 'react';

export interface RealtimeEvent {
  type: string;
  payload?: Record<string, unknown>;
  timestamp: string;
}

interface RealtimeContextValue {
  connected: boolean;
  lastEvent: RealtimeEvent | null;
}

const RealtimeContext = createContext<RealtimeContextValue>({ connected: false, lastEvent: null });

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<RealtimeEvent | null>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }

    const rawBackend = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '');
    const wsUrl = rawBackend
      ? `${rawBackend.replace(/^http/, 'ws')}/ws`
      : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;
    let ws: WebSocket | null = null;

    const connect = () => {
      if (ws || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
      try {
        ws = new WebSocket(wsUrl);
        ws.onopen = () => setConnected(true);
        ws.onclose = () => {
          setConnected(false);
          ws = null;
        };
        ws.onerror = () => setConnected(false);
        ws.onmessage = (evt) => {
          try {
            setLastEvent(JSON.parse(evt.data));
          } catch {
            // ignore non-json message
          }
        };
      } catch {
        setConnected(false);
      }
    };

    const handleOffline = () => {
      ws?.close();
      ws = null;
      setConnected(false);
    };

    connect();
    window.addEventListener('online', connect);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', connect);
      window.removeEventListener('offline', handleOffline);
      ws?.close();
    };
  }, []);

  return (
    <RealtimeContext.Provider value={{ connected, lastEvent }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  return useContext(RealtimeContext);
}
