import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/**
 * Silueta estilizada de trucha común (aleta dorsal, cola, ojo y pintas).
 */
export function TroutIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Cuerpo de trucha */}
      <path d="M2.5 12.2C5.2 7.6 11.4 6.6 16.4 10.6c1.9-1.7 3.7-2.8 5.1-3-.9 2.9-.9 6.1 0 9-1.4-.2-3.2-1.3-5.1-3-5 4-11.2 3-13.9-1.4Z" />
      {/* Aleta dorsal */}
      <path d="M9.4 7.7 11.4 5.2c1.2.4 2.1 1.3 2.5 2.6" />
      {/* Ojo */}
      <circle cx="6.2" cy="11.4" r="0.75" fill="currentColor" stroke="none" />
      {/* Pintas de trucha */}
      <circle cx="10.2" cy="11.2" r="0.55" fill="currentColor" stroke="none" />
      <circle cx="12.4" cy="12.2" r="0.55" fill="currentColor" stroke="none" />
      <circle cx="14.1" cy="10.9" r="0.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Mapa desplegado con un río sinuoso en el centro.
 */
export function RiverMapIcon({ className = 'h-5 w-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M3 6.2 9 4l6 2.2L21 4v13.8L15 20l-6-2.2L3 20V6.2Z" />
      <path d="M9 4v13.8" opacity={0.45} />
      <path d="M15 6.2V20" opacity={0.45} />
      <path d="M6.2 15.8c1.6-2 4.1-1.7 5.2-3.7 1-1.9 3.6-1.8 6.1-3.9" strokeWidth={2.1} />
    </svg>
  );
}

/**
 * Documento oficial con sello de verificación.
 */
export function OfficialSealIcon({ className = 'h-5 w-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="M8.5 11.5h4.5" />
      <path d="M8.5 14.5h3" />
      <circle cx="15.5" cy="15.5" r="2.8" />
      <path d="m14.4 15.5.8.8 1.5-1.5" />
    </svg>
  );
}

/**
 * Anzuelo sin arponcillo (pesca sin muerte).
 */
export function HookBarblessIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle cx="15" cy="5" r="1.8" />
      <path d="M15 6.8v9.4a4.5 4.5 0 0 1-9 0v-2.4l1.8-1.8" />
    </svg>
  );
}

/**
 * Guía de campo abierta con marcador para el glosario.
 */
export function GlossaryBookIcon({ className = 'h-5 w-5', ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 6.2c-1.8-1.4-4.5-2-7.5-1.7a1 1 0 0 0-.9 1v12.4a1 1 0 0 0 1.1 1c2.8-.3 5.4.3 7.3 1.7 1.9-1.4 4.5-2 7.3-1.7a1 1 0 0 0 1.1-1V5.5a1 1 0 0 0-.9-1c-3-.3-5.7.3-7.5 1.7Z" />
      <path d="M12 6.2v14.4" />
      <path d="M16 4.6v5.2l1.6-1.1 1.6 1.1V4.5" />
    </svg>
  );
}
