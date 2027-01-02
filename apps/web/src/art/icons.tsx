// Íconos exportados del archivo de Penpot.
const ICONS = {
  back: { size: 20, art: <><path d="M12.5 4L6.5 10L12.5 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  arrow: { size: 16, art: <><path d="M3 8L13 8M9 4L13 8L9 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  check: { size: 16, art: <><path d="M3.33 8.33L6.33 11.33L12.66 4.66" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></> },
  stop: { size: 18, art: <><rect x="4.5" y="4.5" width="9" height="9" rx="2" fill="currentColor"/></> },
  reset: { size: 18, art: <><path d="M3.75 9C3.75 11.48 5.5 13.63 7.94 14.13C10.37 14.64 12.83 13.36 13.82 11.07C14.8 8.78 14.05 6.12 12.01 4.69C9.97 3.26 7.21 3.46 5.39 5.17M3.75 3L3.75 6.37L7.12 6.37" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  play: { size: 18, art: <><path d="M5.25 3.37L5.25 14.62L14.25 9Z" fill="currentColor"/></> },
  alert: { size: 22, art: <><path d="M11 2.29L21.08 19.7L0.91 19.7Z" fill="currentColor"/><rect x="9.9" y="8.25" width="2.2" height="5.96" rx="1" fill="var(--superficie)"/><rect x="9.9" y="15.49" width="2.2" height="2.2" rx="1.2" fill="var(--superficie)"/></> },
  bulb: { size: 22, art: <><path d="M8.25 16.5L13.75 16.5M9.16 19.25L12.83 19.25M7.79 13.75C5.85 12.35 5.03 9.87 5.76 7.59C6.49 5.32 8.61 3.78 11 3.78C13.38 3.78 15.5 5.32 16.23 7.59C16.96 9.87 16.14 12.35 14.2 13.75L14.2 14.66L7.79 14.66L7.79 13.75" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></> },
  code: { size: 18, art: <><path d="M6 4.5L1.5 9L6 13.5M12 4.5L16.5 9L12 13.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  term: { size: 18, art: <><path d="M3 4.5L7.5 9L3 13.5M9 13.5L15 13.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  gear: { size: 20, art: <><path d="M3.34 6.25L16.66 6.25M3.34 13.75L16.66 13.75" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/><ellipse cx="12.5" cy="6.25" rx="3" ry="3" fill="currentColor"/><ellipse cx="7.5" cy="13.75" rx="3" ry="3" fill="currentColor"/></> },
  plus: { size: 22, art: <><path d="M11 4.58L11 17.41M4.59 11L17.42 11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  minus: { size: 22, art: <><path d="M4.59 11L17.42 11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  fit: { size: 22, art: <><path d="M3.67 8.25L3.67 3.66L8.25 3.66M13.75 3.66L18.34 3.66L18.34 8.25M18.34 13.75L18.34 18.33L13.75 18.33M8.25 18.33L3.67 18.33L3.67 13.75" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  tag: { size: 20, art: <><path d="M3.2 3.2L10 3.2L17 10.2L10.2 17L3.2 10Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/><ellipse cx="7" cy="7" rx="1.5" ry="1.5" fill="currentColor"/></> },
  list: { size: 20, art: <><path d="M7.5 5L17.5 5M7.5 10L17.5 10M7.5 15L17.5 15M3.33 5L3.75 5M3.33 10L3.75 10M3.33 15L3.75 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  sound: { size: 20, art: <><path d="M3 7.5L6 7.5L10 4L10 16L6 12.5L3 12.5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M13 7.5C14.3 8.9 14.3 11.100 13 12.5M15.500 5C18.2 7.800 18.2 12.200 15.500 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></> },
  mute: { size: 20, art: <><path d="M3 7.5L6 7.5L10 4L10 16L6 12.5L3 12.5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M13.300 7.800L17.700 12.200M17.700 7.800L13.300 12.200" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></> },
  flag: { size: 16, art: <><path d="M4 14L4 2.66L11.33 2.66L9.66 5.33L11.33 8L4 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></> },
  search: { size: 18, art: <><path d="M12 12L15.75 15.75M13.5 8.25C13.5 11.15 11.14 13.5 8.25 13.5C5.35 13.5 3 11.15 3 8.25C3 5.36 5.35 3 8.25 3C11.14 3 13.5 5.36 13.5 8.25" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></> },
  home: { size: 20, art: <><path d="M3.33 9.16L10 3.33L16.66 9.16L16.66 16.66L12.08 16.66L12.08 11.66L7.91 11.66L7.91 16.66L3.33 16.66Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/></> },
  chip: { size: 20, art: <><rect x="5.83" y="5.83" width="8.33" height="8.33" rx="1.5" fill="currentColor"/><path d="M7.5 2.5L7.5 5.83M12.5 2.5L12.5 5.83M7.5 14.16L7.5 17.5M12.5 14.16L12.5 17.5M2.5 7.5L5.83 7.5M2.5 12.5L5.83 12.5M14.16 7.5L17.5 7.5M14.16 12.5L17.5 12.5" fill="none" stroke="currentColor" strokeWidth="2"/></> },
  down: { size: 20, art: <><path d="M5 7.5L10 12.5L15 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></> },
  clock: { size: 18, art: <><path d="M9 2.25C5.27 2.25 2.25 5.27 2.25 9C2.25 12.73 5.27 15.75 9 15.75C12.73 15.75 15.75 12.73 15.75 9C15.75 5.27 12.73 2.25 9 2.25M9 5.25L9 9L11.25 10.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></> },
  eye: { size: 24, art: <><path d="M2 12C5 7 8 5 12 5C16 5 19 7 22 12C19 17 16 19 12 19C8 19 5 17 2 12M12 9C10.34 9 9 10.34 9 12C9 13.66 10.34 15 12 15C13.66 15 15 13.66 15 12C15 10.34 13.66 9 12 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></> },
  'eye-off': { size: 24, art: <><path d="M2 12C5 7 8 5 12 5C16 5 19 7 22 12C19 17 16 19 12 19C8 19 5 17 2 12M12 9C10.34 9 9 10.34 9 12C9 13.66 10.34 15 12 15C13.66 15 15 13.66 15 12C15 10.34 13.66 9 12 9M4 20L20 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></> },
};
export type IconName = keyof typeof ICONS;

export function Icon({ name, size }: { name: IconName; size?: number }) {
  const i = ICONS[name];
  return <svg className="icon" width={size ?? i.size} height={size ?? i.size} viewBox={`0 0 ${i.size} ${i.size}`} aria-hidden="true">{i.art}</svg>;
}
