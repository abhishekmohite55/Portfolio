import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';

export type Link = { label: string; href: string };
export type Button = Link & { style: 'primary' | 'ghost' };
export type Status = { label: string; color: string };
export type Project = { name: string; note: string; status: string; href: string };
export type ToolStrip = { label: string; place: 'landing' | 'projects'; direction: 'left' | 'right'; speed: number; items: { name: string; logo: string }[] };

export type SiteConfig = {
  site: { title: string; description: string; prompt: string; name: string; role: string; logo: string[] };
  colors: { intro: string; stage: string; curtain: string; ink: string; muted: string; light: string; aurora: [string, string, string] };
  fonts: { sans: string; serif: string; mono: string };
  aurora: { duration: number; intensity: number };
  character: { folder: string };
  hero: { headline: string; text: string; buttons: Button[] };
  nav: Link[];
  statuses: Record<string, Status>;
  projects: { heading: string; items: Project[] };
  tools: ToolStrip[];
};

const root = process.cwd();

// Read on every request in dev, so edits show on reload.
export function loadConfig(): SiteConfig {
  const cfg = yaml.load(readFileSync(join(root, 'config.yaml'), 'utf8')) as SiteConfig;
  for (const p of cfg.projects.items) {
    if (!cfg.statuses[p.status]) throw new Error(`config.yaml: project "${p.name}" has unknown status "${p.status}"`);
  }
  for (const s of cfg.tools) {
    if (s.place !== 'landing' && s.place !== 'projects') throw new Error(`config.yaml: tool strip "${s.label}" has unknown place "${s.place}"`);
    for (const it of s.items) {
      if (!existsSync(join(root, 'public/logos', `${it.logo}.svg`))) throw new Error(`config.yaml: no logo public/logos/${it.logo}.svg for "${it.name}"`);
    }
  }
  if (cfg.colors.aurora?.length !== 3) throw new Error('config.yaml: colors.aurora needs exactly 3 colours');
  return cfg;
}
