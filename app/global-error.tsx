'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#03050C',
          color: '#F7F3E8',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          padding: '24px',
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '100%',
            borderRadius: '24px',
            border: '1px solid rgba(212,175,55,0.35)',
            background: '#0A122A',
            padding: '32px',
            textAlign: 'center',
          }}
        >
          <h1 style={{ margin: 0, color: '#F3D274', fontSize: '24px' }}>
            New Year Secret Friend 2027
          </h1>
          <p style={{ marginTop: '12px', color: '#CBD5E1', fontSize: '14px', lineHeight: 1.6 }}>
            A server configuration error occurred while loading the application. Check Vercel
            Environment Variables and ensure Supabase is connected.
          </p>
          {error?.digest && (
            <p style={{ marginTop: '12px', color: '#94A3B8', fontSize: '12px', fontFamily: 'monospace' }}>
              Digest: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: '20px',
              padding: '10px 24px',
              borderRadius: '999px',
              border: 'none',
              background: '#D4AF37',
              color: '#0B0E18',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
