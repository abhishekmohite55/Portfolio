import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';

export type Link = { label: string; href: string };
export type NavItem = Link & { icon: string }; // icon: a key of ICONS in components/TabBar.tsx
export type Button = Link & { style: 'primary' | 'ghost' | 'download' };
export type Status = { label: string; color: string };
export type Project = { name: string; note: string; status: string; href: string };
export type ToolStrip = { label: string; place: 'landing' | 'projects' | 'skills' | 'code' | 'certs'; direction: 'left' | 'right'; speed: number; items: { name: string; logo: string }[] };
export type WorkProject = {
  name: string;
  hint: string;
  status: string;
  desc: string;
  tools: { name: string; role: string }[];
  shots: string[];
  links: Link[];
  back: { what: string; points: string[]; stack: { name: string; logo?: string }[] };
};
export type TerminalConfig = {
  eyebrow: string; heading: string; user: string; host: string; login: string;
  whoami: string[]; github: string; info: [string, string][]; logo: string;
  snaps: Snap[];
};
// A code snapshot card: `vim +start file` opens `code` (the file's real lines from `start`) in the terminal.
export type Snap = { project: string; file: string; start: number; total: number; title: string; text: string; tags: string[]; code: string };
export type Cert = { name: string; issuer: string; level: string; code: string; issued: string; until: string; badge: string; href: string };
export type Skill = { title: string; stat: string; unit: string; proof: string; tools: { name: string; role: string }[]; projects: { name: string; how: string }[] };
export type ContactLink = { kind: 'email' | 'linkedin' | 'phone'; value: string; href: string };
export type BandItem = { value: string; label: string } | { skills: Record<string, string[]> };

export type SiteConfig = {
  site: { title: string; url: string; description: string; prompt: string; name: string; role: string; intro_hours: number; logo: string[] };
  colors: { intro: string; stage: string; curtain: string; ink: string; muted: string; light: string; accent: string; accent_soft: string; aurora: [string, string, string] };
  fonts: { sans: string; text: string; serif: string; mono: string };
  aurora: { duration: number; intensity: number };
  character: { folder: string; height: number; follow: number; wake_px: number };
  layout: { backdrop_width: number; ascii?: boolean; ascii_phone?: boolean; tilt?: number; ascii_dark: number; ascii_light: number; hover_delay_ms: number; nav: { height: number; left: number; cv_left: number; cv_right: number } };
  hero: { badge: string; headline: string; text: string; buttons: Button[] };
  nav: NavItem[];
  cv: { file: string; drive_id: string; name: string; label: string };
  flip_hint: { icon: boolean; line: boolean; lean: boolean; click: string; tap_projects: string; tap_skills: string };
  statuses: Record<string, Status>;
  projects: { heading: string; items: Project[] };
  tools: ToolStrip[];
  work: { eyebrow: string; heading: string; projects: WorkProject[]; band: BandItem[] };
  terminal: TerminalConfig;
  certs: { eyebrow: string; heading: string; items: Cert[] };
  skills: { eyebrow: string; heading: string; items: Skill[] };
  contact: { eyebrow: string; heading: string; turnstile_sitekey: string; meeting: { link: string; minutes: number; from: string; inbox: string }; limits: { per_hour: number; per_day: number; emails_per_day: number }; send_timeout_ms: number; time_zone: string; start_time: string; minute_step: number; max_length: { name: number; email: number; message: number }; links: ContactLink[] };
  footer: { items: string[]; status: string; copyright: string; socials: { kind: string; label: string; href: string }[] };
};

const root = process.cwd();
const logoExists = (logo: string) => existsSync(join(root, 'public/logos', `${logo}.svg`));

// Read on every request in dev, so edits show on reload.
// config.yaml as it is, with no checks: for the server routes (app/api/contact, app/resume.pdf), which run where public/ is not.
export const readConfig = () => yaml.load(readFileSync(join(root, 'config.yaml'), 'utf8')) as SiteConfig;

export function loadConfig(): SiteConfig {
  const cfg = readConfig();
  for (const p of cfg.projects.items) {
    if (!cfg.statuses[p.status]) throw new Error(`config.yaml: project "${p.name}" has unknown status "${p.status}"`);
  }
  if (!cfg.cv?.name || !cfg.cv.drive_id) throw new Error('config.yaml: cv needs a name and a drive_id (the Google Drive file ID)');
  if (!(cfg.site.intro_hours >= 0)) throw new Error('config.yaml: site.intro_hours must be a number, 0 or more');
  if (!cfg.layout.nav) throw new Error('config.yaml: layout.nav is missing');
  if (!/^\d\d:\d\d$/.test(cfg.contact.start_time) || !(cfg.contact.minute_step > 0)) throw new Error('config.yaml: contact needs start_time ("HH:MM", in quotes) and minute_step');
  if (!cfg.flip_hint) throw new Error('config.yaml: flip_hint is missing');
  for (const s of cfg.tools) {
    if (!['landing', 'projects', 'skills', 'code', 'certs'].includes(s.place)) throw new Error(`config.yaml: tool strip "${s.label}" has unknown place "${s.place}"`);
    for (const it of s.items) {
      if (!logoExists(it.logo)) throw new Error(`config.yaml: no logo public/logos/${it.logo}.svg for "${it.name}"`);
    }
  }
  for (const p of cfg.work.projects) {
    if (!cfg.statuses[p.status]) throw new Error(`config.yaml: work project "${p.name}" has unknown status "${p.status}"`);
    if (p.tools.length !== 4) throw new Error(`config.yaml: work project "${p.name}" needs exactly 4 tools`);
    if (!p.links.length) throw new Error(`config.yaml: work project "${p.name}" needs at least one link`);
    for (const f of p.shots) {
      if (!existsSync(join(root, 'public/projects', f))) throw new Error(`config.yaml: no screenshot public/projects/${f} for "${p.name}"`);
    }
    for (const t of p.back.stack) {
      if (t.logo && !logoExists(t.logo)) throw new Error(`config.yaml: no logo public/logos/${t.logo}.svg for "${t.name}" in "${p.name}"`);
    }
  }
  if (!cfg.terminal?.logo) throw new Error('config.yaml: terminal.logo is missing');
  for (const row of cfg.terminal.info) {
    if (!Array.isArray(row) || row.length !== 2) throw new Error('config.yaml: each terminal.info line needs [label, value]');
  }
  for (const s of cfg.terminal.snaps ?? []) {
    if (!s.code || !(s.start >= 1) || !(s.total >= s.start)) throw new Error(`config.yaml: terminal snap "${s.file}" needs code, start and total`);
  }
  for (const c of cfg.certs?.items ?? []) {
    if (!existsSync(join(root, 'public/certs', c.badge))) throw new Error(`config.yaml: no badge public/certs/${c.badge} for "${c.name}"`);
    if (!c.href) throw new Error(`config.yaml: cert "${c.name}" needs a verify link (href)`);
  }
  const workNames = new Set(cfg.work.projects.map((p) => p.name));
  for (const s of cfg.skills?.items ?? []) {
    if (!s.projects?.length) throw new Error(`config.yaml: skill "${s.title}" needs at least one project`);
    if (!s.tools?.length || s.tools.length > 3) throw new Error(`config.yaml: skill "${s.title}" needs 1 to 3 tools`);
    for (const p of s.projects) {
      if (!workNames.has(p.name)) throw new Error(`config.yaml: skill "${s.title}" names "${p.name}", which is not a project in work:`);
    }
  }
  if (!cfg.contact?.turnstile_sitekey) throw new Error('config.yaml: contact.turnstile_sitekey is missing');
  const { meeting, limits } = cfg.contact;
  if (!meeting?.link || !meeting.from || !meeting.inbox || !(meeting.minutes > 0)) throw new Error('config.yaml: contact.meeting needs link, minutes, from and inbox');
  if (!(limits?.per_hour > 0 && limits.per_day > 0 && limits.emails_per_day > 0)) throw new Error('config.yaml: contact.limits needs per_hour, per_day and emails_per_day, all above 0');
  if (!cfg.contact.time_zone) throw new Error('config.yaml: contact.time_zone is missing');
  const { send_timeout_ms, max_length } = cfg.contact;
  if (!(send_timeout_ms > 0 && max_length?.name > 0 && max_length.email > 0 && max_length.message > 0)) throw new Error('config.yaml: contact needs send_timeout_ms and max_length (name, email, message), all above 0');
  for (const l of cfg.contact?.links ?? []) {
    if (!['email', 'linkedin', 'phone'].includes(l.kind)) throw new Error(`config.yaml: contact link "${l.value}" has unknown kind "${l.kind}" (email, linkedin or phone)`);
    if (!l.href) throw new Error(`config.yaml: contact link "${l.value}" needs an href`);
  }
  if (!cfg.footer?.items) throw new Error('config.yaml: footer is missing');
  for (const l of cfg.footer.socials ?? []) {
    if (!['linkedin', 'github', 'email', 'phone', 'instagram'].includes(l.kind)) throw new Error(`config.yaml: footer social "${l.label}" has unknown kind "${l.kind}" (linkedin, github, email, phone or instagram)`);
    if (!l.href) throw new Error(`config.yaml: footer social "${l.label}" needs an href`);
  }
  cfg.footer.socials ??= [];
  if (cfg.colors.aurora?.length !== 3) throw new Error('config.yaml: colors.aurora needs exactly 3 colours');
  return cfg;
}
