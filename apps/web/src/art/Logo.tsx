/** La µ de «micro» trazada como una señal digital: bajo y luego alto. */
export const Logo = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Learn Micro">
    <rect width="64" height="64" rx="14" fill="#1D4B47" />
    <path fill="#FFC928" d="M12 13a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2V33H33V17a6 6 0 0 1 6-6H51a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H44V38a6 6 0 0 1-6 6H23v7a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2Z" />
  </svg>
);
