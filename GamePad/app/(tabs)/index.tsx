// GamePad/app/(tabs)/index.tsx

import { useGamepadSocket } from '@/hooks/useGamePad';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScreenOrientation from 'expo-screen-orientation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';

const PORT = 3001;
const STORAGE_KEY = 'gamepad_server_ip';

const PLAYER_COLORS: Record<string, { primary: string; glow: string; bg: string }> = {
  player1: { primary: '#E53935', glow: '#FF6659', bg: '#1a0505' },
  player2: { primary: '#1E88E5', glow: '#6AB7FF', bg: '#050d1a' },
  player3: { primary: '#43A047', glow: '#76D275', bg: '#051a06' },
  player4: { primary: '#FB8C00', glow: '#FFB74D', bg: '#1a0e00' },
};

type ButtonField = 'left' | 'right' | 'action';

// ─────────────────────────────────────────────────────────────
// Pantalla de ingreso de IP
// ─────────────────────────────────────────────────────────────
function IPScreen({ onConnect }: { onConnect: (ip: string) => void }) {
  const [ip, setIp] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Cargar IP guardada
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved) setIp(saved);
      setLoading(false);
    });
  }, []);

  const handleConnect = () => {
    const clean = ip.trim();
    if (!clean) { setError('Ingresá la IP del servidor'); return; }
    // Validación básica de formato IP
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipRegex.test(clean)) { setError('Formato inválido. Ej: 192.168.0.63'); return; }
    AsyncStorage.setItem(STORAGE_KEY, clean);
    setError('');
    onConnect(clean);
  };

  const handleClear = () => {
    AsyncStorage.removeItem(STORAGE_KEY);
    setIp('');
  };

  if (loading) return null;

  return (
    <KeyboardAvoidingView
      style={styles.ipRoot}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" />

      <Text style={styles.ipTitle}>🎮 GAMEPAD</Text>
      <Text style={styles.ipSubtitle}>Ingresá la IP del servidor</Text>

      <View style={styles.ipInputRow}>
        <TextInput
          style={styles.ipInput}
          value={ip}
          onChangeText={(t) => { setIp(t); setError(''); }}
          placeholder="192.168.0.63"
          placeholderTextColor="#444"
          keyboardType="numeric"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleConnect}
          selectionColor="#4CAF50"
        />
        <Text style={styles.ipPort}>:{PORT}</Text>
      </View>

      {error ? <Text style={styles.ipError}>{error}</Text> : null}

      <TouchableOpacity style={styles.ipBtn} onPress={handleConnect} activeOpacity={0.8}>
        <Text style={styles.ipBtnText}>CONECTAR</Text>
      </TouchableOpacity>

      {ip ? (
        <TouchableOpacity onPress={handleClear} style={styles.ipClearBtn}>
          <Text style={styles.ipClearText}>Borrar IP guardada</Text>
        </TouchableOpacity>
      ) : null}

      <Text style={styles.ipHint}>
        Encontrá la IP corriendo{'\n'}
        <Text style={styles.ipHintCode}>node Servidor.js</Text>
        {'\n'}en la PC del servidor
      </Text>
    </KeyboardAvoidingView>
  );
}

// ─────────────────────────────────────────────────────────────
// Pantalla principal del gamepad
// ─────────────────────────────────────────────────────────────
function GamePadScreen({ serverUrl, onDisconnect }: { serverUrl: string; onDisconnect: () => void }) {
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [pressed, setPressed] = useState<Record<ButtonField, boolean>>({
    left: false, right: false, action: false,
  });

  const btnRefs = useRef<Record<ButtonField, { x: number; y: number; w: number; h: number } | null>>({
    left: null, right: null, action: null,
  });
  const viewRefs = useRef<Record<ButtonField, View | null>>({
    left: null, right: null, action: null,
  });
  const activeTouches = useRef<Map<number, ButtonField>>(new Map());
  const inputsRef = useRef({ left: false, right: false, action: false, joystick: { x: 0, y: 0 } });

  const { sendInput, status } = useGamepadSocket({
    serverUrl,
    onJoined: ({ playerId: pid, slot: s }) => { setPlayerId(pid); },
    onRejected: () => setRejected(true),
  });

  const colors = PLAYER_COLORS[playerId ?? 'player1'];
  const flush = useCallback(() => sendInput(inputsRef.current), [sendInput]);

  const measureBtn = useCallback((field: ButtonField) => {
    const ref = viewRefs.current[field];
    if (!ref) return;
    (ref as any).measure((_fx: number, _fy: number, w: number, h: number, px: number, py: number) => {
      btnRefs.current[field] = { x: px, y: py, w, h };
    });
  }, []);

  const hitTest = useCallback((px: number, py: number): ButtonField | null => {
    for (const [field, rect] of Object.entries(btnRefs.current) as [ButtonField, typeof btnRefs.current[ButtonField]][]) {
      if (!rect) continue;
      if (px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h) return field;
    }
    return null;
  }, []);

  const handleTouchStart = useCallback((e: any) => {
    const changedTouches = e.nativeEvent.changedTouches;
    let changed = false;
    for (const touch of changedTouches) {
      const field = hitTest(touch.pageX, touch.pageY);
      if (field && !activeTouches.current.has(touch.identifier)) {
        activeTouches.current.set(touch.identifier, field);
        inputsRef.current = { ...inputsRef.current, [field]: true };
        if (Platform.OS !== 'web') Vibration.vibrate(25);
        changed = true;
      }
    }
    if (changed) { setPressed({ ...inputsRef.current }); flush(); }
  }, [hitTest, flush]);

  const handleTouchEnd = useCallback((e: any) => {
    const changedTouches = e.nativeEvent.changedTouches;
    let changed = false;
    for (const touch of changedTouches) {
      const field = activeTouches.current.get(touch.identifier);
      if (field) {
        activeTouches.current.delete(touch.identifier);
        const stillActive = [...activeTouches.current.values()].includes(field);
        if (!stillActive) {
          inputsRef.current = { ...inputsRef.current, [field]: false };
          changed = true;
        }
      }
    }
    if (changed) { setPressed({ ...inputsRef.current }); flush(); }
  }, [flush]);

  const toggleOrientation = useCallback(async () => {
    if (isLandscape) {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      setIsLandscape(false);
    } else {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
      setIsLandscape(true);
    }
    setTimeout(() => {
      (['left', 'right', 'action'] as ButtonField[]).forEach(measureBtn);
    }, 500);
  }, [isLandscape, measureBtn]);

  useEffect(() => () => { ScreenOrientation.unlockAsync(); }, []);

  const statusColor =
    status === 'connected' ? '#43A047' :
    status === 'connecting' ? '#FB8C00' :
    status === 'error' ? '#E53935' : '#555';

  if (rejected) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: '#0a0a0f' }]}>
        <Text style={[styles.bigText, { color: '#E53935' }]}>Sala llena</Text>
        <Text style={styles.subText}>Ya hay 4 jugadores conectados</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDisconnect}>
          <Text style={styles.backBtnText}>← Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!playerId) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: '#0a0a0f' }]}>
        <Text style={[styles.bigText, { color: '#fff' }]}>GAMEPAD</Text>
        <Text style={[styles.subText, { color: statusColor }]}>
          {status === 'connected'  ? 'Conectado — asignando...' :
           status === 'connecting' ? 'Conectando...' :
           status === 'error'      ? 'Error de conexión' : 'Desconectado'}
        </Text>
        <Text style={styles.subText}>{serverUrl}</Text>
        {status === 'error' && (
          <TouchableOpacity style={styles.backBtn} onPress={onDisconnect}>
            <Text style={styles.backBtnText}>← Cambiar IP</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View
      style={[styles.root, { backgroundColor: colors.bg }]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={handleTouchStart}
      onResponderMove={handleTouchStart}
      onResponderRelease={handleTouchEnd}
      onResponderTerminate={handleTouchEnd}
    >
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Text style={[styles.playerLabel, { color: colors.primary }]}>
          {playerId.toUpperCase()}
        </Text>
        <View style={[styles.orientationBtn, { borderColor: colors.primary }]} onTouchEnd={toggleOrientation}>
          <Text style={[styles.orientationLabel, { color: colors.primary }]}>
            {isLandscape ? '📱' : '📲'}
          </Text>
        </View>
        <Text style={[styles.statusDot, { color: statusColor }]}>●</Text>
      </View>

      <View style={styles.controls}>
        <View style={styles.dpad}>
          <View style={styles.dpadRow}>
            <View
              ref={(r) => { viewRefs.current.left = r; }}
              onLayout={() => measureBtn('left')}
              style={[styles.btn, { borderColor: colors.primary },
                pressed.left && { backgroundColor: colors.primary + '33', borderColor: colors.glow }]}
            >
              <Text style={styles.btnLabel}>◀</Text>
            </View>
            <View style={[styles.dpadCenter, { backgroundColor: colors.primary + '22' }]} />
            <View
              ref={(r) => { viewRefs.current.right = r; }}
              onLayout={() => measureBtn('right')}
              style={[styles.btn, { borderColor: colors.primary },
                pressed.right && { backgroundColor: colors.primary + '33', borderColor: colors.glow }]}
            >
              <Text style={styles.btnLabel}>▶</Text>
            </View>
          </View>
        </View>

        <View
          ref={(r) => { viewRefs.current.action = r; }}
          onLayout={() => measureBtn('action')}
          style={[styles.actionBtn, { borderColor: colors.primary },
            pressed.action && { backgroundColor: colors.primary + '33', borderColor: colors.glow }]}
        >
          <Text style={[styles.actionLabel, { color: colors.glow }]}>✦</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerSub}>{serverUrl}</Text>
        <Text style={[styles.footerHint, { color: colors.primary + '66' }]}>
          Tocá varios botones a la vez ✓
        </Text>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Root: maneja qué pantalla mostrar
// ─────────────────────────────────────────────────────────────
export default function Root() {
  const [serverUrl, setServerUrl] = useState<string | null>(null);

  const handleConnect = (ip: string) => {
    setServerUrl(`http://${ip}:${PORT}`);
  };

  const handleDisconnect = () => {
    setServerUrl(null);
  };

  if (!serverUrl) {
    return <IPScreen onConnect={handleConnect} />;
  }

  return <GamePadScreen serverUrl={serverUrl} onDisconnect={handleDisconnect} />;
}

// ─────────────────────────────────────────────────────────────
// Estilos
// ─────────────────────────────────────────────────────────────
const BTN = 76;

const styles = StyleSheet.create({
  // ── IP Screen ──
  ipRoot: {
    flex: 1,
    backgroundColor: '#0a0a0f',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  ipTitle: {
    fontSize: 32, fontWeight: '900', letterSpacing: 6, color: '#fff', marginBottom: 4,
  },
  ipSubtitle: {
    fontSize: 14, color: '#555', letterSpacing: 0.5, marginBottom: 8,
  },
  ipInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 4,
    backgroundColor: '#111',
  },
  ipInput: {
    flex: 1,
    fontSize: 22,
    color: '#fff',
    fontWeight: '700',
    letterSpacing: 1,
    paddingVertical: 10,
  },
  ipPort: {
    fontSize: 18, color: '#4CAF50', fontWeight: '700',
  },
  ipError: {
    color: '#E53935', fontSize: 13, alignSelf: 'flex-start',
  },
  ipBtn: {
    width: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  ipBtnText: {
    color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 3,
  },
  ipClearBtn: {
    marginTop: 4,
  },
  ipClearText: {
    color: '#555', fontSize: 13, textDecorationLine: 'underline',
  },
  ipHint: {
    marginTop: 24,
    color: '#333',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 20,
  },
  ipHintCode: {
    color: '#4CAF50', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },

  // ── GamePad ──
  root: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? 40 : 56,
    paddingHorizontal: 24,
  },
  center: { justifyContent: 'center', alignItems: 'center', gap: 12 },
  bigText: { fontSize: 28, fontWeight: '900', letterSpacing: 6 },
  subText: { fontSize: 14, color: '#555', letterSpacing: 0.5 },
  backBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  backBtnText: { color: '#aaa', fontSize: 14 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 20,
  },
  playerLabel: { fontSize: 24, fontWeight: '900', letterSpacing: 6 },
  orientationBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  orientationLabel: { fontSize: 18 },
  statusDot: { fontSize: 18 },
  controls: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 8,
  },
  dpad: { gap: 6 },
  dpadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dpadCenter: { width: BTN, height: BTN, borderRadius: 12 },
  btn: {
    width: BTN, height: BTN, borderRadius: 12, borderWidth: 2,
    backgroundColor: '#111', alignItems: 'center', justifyContent: 'center',
  },
  btnLabel: { color: '#ccc', fontSize: 24, fontWeight: '700' },
  actionBtn: {
    width: 110, height: 110, borderRadius: 55, borderWidth: 3,
    backgroundColor: '#111', alignItems: 'center', justifyContent: 'center',
  },
  actionLabel: { fontSize: 40, fontWeight: '900' },
  footer: { paddingBottom: 36, alignItems: 'center', gap: 4 },
  footerSub: { fontSize: 11, color: '#333', letterSpacing: 0.5 },
  footerHint: { fontSize: 10, letterSpacing: 0.3 },
});