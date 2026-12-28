import { getDB } from '@/lib/db';
import { HomeClient } from '@/components/HomeClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const initialSummary = await getDB().getPublicEventSummary();
  return <HomeClient initialSummary={initialSummary} />;
}
