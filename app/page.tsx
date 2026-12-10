import Home from '@/components/Home';
import { loadConfig, loadLogoPath } from '@/lib/config';

export const dynamic = 'force-dynamic'; // re-read config.yaml on each request in dev

export default function Page() {
  return <Home config={loadConfig()} logoPath={loadLogoPath()} />;
}
