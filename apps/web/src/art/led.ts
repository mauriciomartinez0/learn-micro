import type { LedColor } from '@learn-micro/core-circuit';

/** Tonos de cada LED: apagado, encendido, y el resplandor de fuera y de dentro. `deep` es la luz propia en 3D. */
export const LED_ART: Record<LedColor, { thumb: string; off: string; on: string; halo: string; core: string; off3: string; on3: string; deep: string; core3: string }> = {
  red: { thumb: '#ff4d42', off: '#c6403a', on: '#ff3b30', halo: '#ff4d42', core: '#ff8a80', off3: '#d0413a', on3: '#ff5a4d', deep: '#ff2a1c', core3: '#ffd0c8' },
  yellow: { thumb: '#ffc928', off: '#bd9228', on: '#ffd02e', halo: '#ffd23f', core: '#ffe79a', off3: '#cda02c', on3: '#ffd84d', deep: '#f0a000', core3: '#fff3c4' },
  green: { thumb: '#35c465', off: '#2c8a4d', on: '#34e36f', halo: '#3fe87c', core: '#a5f7c1', off3: '#339a59', on3: '#5cf08d', deep: '#0fc24c', core3: '#d2ffe0' },
};
