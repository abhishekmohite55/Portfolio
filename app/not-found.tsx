import ErrorScreen from '@/components/ErrorScreen';

export default function NotFound() {
  return (
    <ErrorScreen prompt=">cd /this-page" heading={'This page\n*doesn’t exist.*'} text="The link may be mistyped.">
      <a className="btn primary" href="/">Back to home</a>
    </ErrorScreen>
  );
}
