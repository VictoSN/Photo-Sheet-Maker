import type { ReactNode } from 'react';

/** Small inline SVG icons (stroke style, currentColor). No emoji anywhere in the UI. */

interface IconProps {
  size?: number;
  className?: string;
}

function Base({ size = 18, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function IconImage(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4 17l5-5 3.5 3.5L15 13l5 5" />
    </Base>
  );
}

export function IconCamera(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3" y="8" width="18" height="11" rx="2" />
      <path d="M9 8l1.5-2.5h3L15 8" />
      <circle cx="12" cy="13.5" r="3.2" />
    </Base>
  );
}

export function IconUpload(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 16V5m0 0L8 9m4-4 4 4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </Base>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 4v11m0 0l-4-4m4 4 4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </Base>
  );
}

export function IconPrint(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M7 8V4h10v4" />
      <rect x="4" y="8" width="16" height="7" rx="1" />
      <rect x="7" y="13" width="10" height="7" rx="1" />
    </Base>
  );
}

export function IconLock(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
    </Base>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  );
}

export function IconMinus(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5 12h14" />
    </Base>
  );
}

export function IconFit(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />
    </Base>
  );
}

export function IconFlip(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 3v18" strokeDasharray="2.5 2.5" />
      <path d="M8.5 8L4.5 12l4 4M15.5 8l4 4-4 4" />
    </Base>
  );
}

export function IconClose(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Base>
  );
}

export function IconCrop(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M7 3v14h14" />
      <path d="M21 17V7a2 2 0 0 0-2-2H9" />
      <path d="M3 17a2 2 0 0 0 2 2h14" />
    </Base>
  );
}

export function IconDoc(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="M9 12h6M9 16h6" />
    </Base>
  );
}

export function IconGrid(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </Base>
  );
}

export function IconBookmark(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M7 4h10v16l-5-4-5 4z" />
    </Base>
  );
}

export function IconExternal(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M14 4h6v6M20 4L10.5 13.5" />
      <path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5" />
    </Base>
  );
}

export function IconSliders(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </Base>
  );
}

export function IconShare(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
    </Base>
  );
}

export function IconRotate(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M21 12a9 9 0 1 1-2.6-6.3" />
      <path d="M21 3v6h-6" />
    </Base>
  );
}

export function IconSwapCamera(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M7 4L3 8l4 4M3 8h14" />
      <path d="M17 20l4-4-4-4M21 16H7" />
    </Base>
  );
}

export function IconFlash(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z" />
    </Base>
  );
}

export function IconPaste(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M9 4h6M9 4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2" />
      <path d="M9 4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2 2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2z" />
      <path d="M9.5 12h5M9.5 16h3" />
    </Base>
  );
}

export function IconWand(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5 19L15 9" />
      <path d="M15 3v3M17.5 5h-3M19 8l.8 2L22 10.8l-2.2.8L19 14l-.8-2.4L16 10.8l2.2-.8z" />
      <path d="M11 13l.5 1.5L13 15l-1.5.5L11 17l-.5-1.5L9 15l1.5-.5z" />
    </Base>
  );
}

export function IconExpand(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />
      <path d="M12 8v8M8 12h8" />
    </Base>
  );
}

export function IconChevron(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6 9l6 6 6-6" />
    </Base>
  );
}

export function IconReset(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.5 10a8 8 0 1 1-.6 5.5" />
      <path d="M4 4v6h6" />
    </Base>
  );
}
