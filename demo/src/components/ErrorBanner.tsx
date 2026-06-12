export default function ErrorBanner({ error }: { error: string | null }) {
  if (!error) return null;
  return <div className="error-banner">error: {error}</div>;
}
