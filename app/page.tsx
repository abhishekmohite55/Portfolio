import Home from '@/components/Home';
import { loadConfig } from '@/lib/config';

export default function Page() {
  return <Home config={loadConfig()} />;
}
