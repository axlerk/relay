import type { SVGProps } from 'react';

/* 24 px grid, 1.75 stroke, drawn for this project. */
const paths = {
  home: 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z',
  logs: 'M5 6h14M5 12h14M5 18h9',
  rates: 'M12 3v18M16.5 7.5c-.6-1.3-2.2-2-4.2-2-2.4 0-4 1.1-4 3s1.5 2.6 4 3.2 4.4 1.2 4.4 3.3-1.8 3.2-4.4 3.2c-2.3 0-4-.9-4.6-2.4',
  mic: 'M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3',
  micOff: 'M9 9v2a3 3 0 0 0 4.6 2.5M15 10V7a3 3 0 0 0-5.7-1.2M6 11a6 6 0 0 0 9.5 4.9M18 11c0 .8-.1 1.5-.4 2.2M12 17v3M4 4l16 16',
  camera: 'M4 7.5h10.5v9H4zM14.5 10.5 20 8v8l-5.5-2.5',
  cameraOff: 'M4 7.5h3m4 0h3.5v3.5M14.5 10.5 20 8v8l-3-1.4M14.5 16.5H4v-9M4 4l16 16',
  phone: 'M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 6.2A2 2 0 0 1 6.5 4z',
  hangup: 'M3.5 14.5c0-1 .3-2 1-2.6 4-3.2 11-3.2 15 0 .7.6 1 1.6 1 2.6l-.2 1.3-4.3-.8v-2.6c-2.3-.8-5.7-.8-8 0v2.6l-4.3.8z',
  people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19a5.5 5.5 0 0 1 11 0M16 11a2.5 2.5 0 1 0-.8-4.9M17 14.2a4.8 4.8 0 0 1 3.5 4.8',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5',
  close: 'M6 6l12 12M18 6 6 18',
  chevronLeft: 'M14.5 6 8.5 12l6 6',
  chevronRight: 'M9.5 6l6 6-6 6',
  sortUp: 'M12 19V5M6.5 10.5 12 5l5.5 5.5',
  sortDown: 'M12 5v14M6.5 13.5 12 19l5.5-5.5',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  plus: 'M12 5v14M5 12h14',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13',
  signOut: 'M14 4.5h5v15h-5M10 8l-4 4 4 4M6 12h9',
  sidebar: 'M4 5h16v14H4zM9.5 5v14',
  alert: 'M12 4 3 19.5h18zM12 10v4.5M12 17.2v.3',
  star: 'M12 4l2.5 5.2 5.7.700-4.2 3.9 1.1 5.7L12 16.7 6.9 19.5 8 13.8 3.8 9.9l5.7-.700z',
  wifiOff: 'M4 4l16 16M5 12.5a10 10 0 0 1 4-2.5M19 12.5a10 10 0 0 0-5.5-2.9M8.5 16a5 5 0 0 1 4-1.4M12 19.5v.2M2.5 9A14 14 0 0 1 7 6.2M21.5 9a14 14 0 0 0-10-3.9',
  video: 'M4 7.5h10.5v9H4zM14.5 10.5 20 8v8l-5.5-2.5',
} as const;

export type IconName = keyof typeof paths;

type IconProps = { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>;

/** Decorative by default; the control that holds it carries the name. */
export function Icon({ name, size = 20, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}
