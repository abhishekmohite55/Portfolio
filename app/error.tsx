'use client';
import ErrorScreen from '@/components/ErrorScreen';

export default function CrashPage() {
  return (
    <ErrorScreen prompt=">run portfolio" heading={'Something\n*broke.*'} text="Reloading usually fixes it.">
      <button className="btn primary" type="button" onClick={() => location.reload()}>Reload</button>
    </ErrorScreen>
  );
}
