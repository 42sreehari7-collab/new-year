export interface SetupDiagnostic {
  title: string;
  message: string;
  code: string;
  envChecks: {
    name: string;
    configured: boolean;
    note: string;
  }[];
  showSchemaStep: boolean;
}

export function isServerlessReadOnly(): boolean {
  return process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
}

export function buildEnvChecklist(): SetupDiagnostic['envChecks'] {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const sessionSecret = process.env.SESSION_SECRET?.trim() || '';
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() || '';

  return [
    {
      name: 'NEXT_PUBLIC_SUPABASE_URL',
      configured: url.startsWith('https://'),
      note: 'Project URL from Supabase Settings → API',
    },
    {
      name: 'SUPABASE_SERVICE_ROLE_KEY',
      configured: serviceKey.length > 20,
      note: 'Server-only service_role key (never anon key)',
    },
    {
      name: 'SESSION_SECRET',
      configured: sessionSecret.length >= 16,
      note: 'Random 32+ char string for signing login cookies',
    },
    {
      name: 'ADMIN_PASSWORD',
      configured: adminPassword.length > 0,
      note: 'Your private password for /admin',
    },
  ];
}

export function buildSetupDiagnostic(err: unknown): SetupDiagnostic {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || 'SETUP_REQUIRED')
      : 'SETUP_REQUIRED';

  const rawMsg = err instanceof Error ? err.message : 'Server database is not configured yet.';

  if (code === 'SCHEMA_MISSING') {
    return {
      title: 'Supabase Tables Not Created Yet',
      message:
        'Your app connected to Supabase, but the required tables (event_state, students, assignments) were not found. Run supabase/schema.sql inside your Supabase SQL Editor, then refresh this page.',
      code,
      envChecks: buildEnvChecklist(),
      showSchemaStep: true,
    };
  }

  if (code === 'INVALID_SUPABASE_KEY') {
    return {
      title: 'Supabase Key Rejected',
      message:
        'Supabase rejected the API key. Make sure SUPABASE_SERVICE_ROLE_KEY in Vercel is set to the secret service_role key (not the public anon key), then redeploy.',
      code,
      envChecks: buildEnvChecklist(),
      showSchemaStep: false,
    };
  }

  if (code === 'MISSING_ENV') {
    return {
      title: 'Missing Vercel Environment Variables',
      message: rawMsg,
      code,
      envChecks: buildEnvChecklist(),
      showSchemaStep: false,
    };
  }

  return {
    title: 'Almost Live — Connect Your Database',
    message: rawMsg,
    code,
    envChecks: buildEnvChecklist(),
    showSchemaStep: true,
  };
}
