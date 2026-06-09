// GamePad/hooks/useGamepadSocket.ts

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

type Status = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface GamepadInputs {
  left:     boolean;
  right:    boolean;
  action:   boolean;
  joystick: { x: number; y: number };
}

interface Config {
  serverUrl:    string;
  autoConnect?: boolean;
  onJoined?:    (data: { playerId: string; slot: number }) => void;
  onRejected?:  () => void;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export function useGamepadSocket({
  serverUrl,
  autoConnect = true,
  onJoined,
  onRejected,
}: Config) {
  const socketRef = useRef<Socket | null>(null);
  const [status, setStatus] = useState<Status>('disconnected');

  const connect = useCallback(() => {
    if (socketRef.current?.connected) return;
    setStatus('connecting');

    const socket = io(serverUrl, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      setStatus('connected');
      // Pedir slot automáticamente al conectar
      socket.emit('join:gamepad');
    });

    socket.on('joined', (data: { playerId: string; slot: number }) => {
      onJoined?.(data);
    });

    socket.on('join:rejected', () => {
      onRejected?.();
    });

    socket.on('disconnect', () => setStatus('disconnected'));
    socket.on('connect_error', () => setStatus('error'));

    socketRef.current = socket;
  }, [serverUrl, onJoined, onRejected]);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setStatus('disconnected');
  }, []);

  // Enviar inputs de movimiento
  const sendInput = useCallback((inputs: GamepadInputs) => {
    if (!socketRef.current?.connected) return;

    socketRef.current.emit('gamepad:input', {
      inputs: {
        left:    Boolean(inputs.left),
        right:   Boolean(inputs.right),
        action:  Boolean(inputs.action),
        joystick: {
          x: clamp(inputs.joystick?.x ?? 0, -1, 1),
          y: clamp(inputs.joystick?.y ?? 0, -1, 1),
        },
      },
      timestamp: Date.now(),
    });
  }, []);

  // Enviar acción de UI (solo P1)
  const sendUI = useCallback((data: { action: string; payload?: any }) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('ui:action', data);
  }, []);

  useEffect(() => {
    if (autoConnect) connect();
    return () => disconnect();
  }, [autoConnect, connect, disconnect]);

  return { status, isConnected: status === 'connected', connect, disconnect, sendInput, sendUI };
}