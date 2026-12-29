export const ROLES = ['interpreter', 'admin'] as const;
export type Role = (typeof ROLES)[number];

type Persona = {
  role: Role;
  label: string;
  blurb: string;
  name: string;
  email: string;
  home: string;
  detail: string;
};

/** The two mock accounts. Every name in this project is invented. */
export const PERSONAS: Record<Role, Persona> = {
  interpreter: {
    role: 'interpreter',
    label: 'Interpreter',
    blurb: 'Go online and take a call',
    name: 'Inés Morel',
    email: 'ines.morel@relay.example',
    home: '/interpreter',
    detail: 'Spanish ↔ English',
  },
  admin: {
    role: 'admin',
    label: 'Admin',
    blurb: 'Review calls and set rates',
    name: 'Tomas Lindqvist',
    email: 'tomas.lindqvist@relay.example',
    home: '/admin/logs',
    detail: 'Northline Interpreting',
  },
};
