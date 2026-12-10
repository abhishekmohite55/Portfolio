import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';

export type Link = { label: string; href: string };
export type Button = Link & { style: 'primary' | 'ghost' };
export type Status = { label: string; color: string };
export type Project = { name: string; note: string; status: string; href: string };

export type SiteConfig = {
  site: { title: string; description: string; prompt: string; role: string };
  colors: { intro: string; stage: string; curtain: string; ink: string; muted: string; light: string; aurora: [string, string, string] };
  fonts: { sans: string; serif: string; mono: string };
  aurora: { duration: number; intensity: number };
  character: { folder: string };
  hero: { headline: string; text: string; buttons: Button[] };
  nav: Link[];
  statuses: Record<string, Status>;
  projects: { heading: string; items: Project[] };
};

const root = process.cwd();

// Read on every request in dev, so edits show on reload.
export function loadConfig(): SiteConfig {
  const cfg = yaml.load(readFileSync(join(root, 'config.yaml'), 'utf8')) as SiteConfig;
  for (const p of cfg.projects.items) {
    if (!cfg.statuses[p.status]) throw new Error(`config.yaml: project "${p.name}" has unknown status "${p.status}"`);
  }
  if (cfg.colors.aurora?.length !== 3) throw new Error('config.yaml: colors.aurora needs exactly 3 colours');
  return cfg;
}

// The wordmark path, taken from the logo file so it lives in one place.
export function loadLogoPath(): string {
  const svg = readFileSync(join(root, 'assets/logo/abhishek-mohite-logo.svg'), 'utf8');
  const d = svg.match(/<path[^>]*\sd="([^"]+)"/)?.[1];
  if (!d) throw new Error('assets/logo/abhishek-mohite-logo.svg: no path found');
  return d;
}
