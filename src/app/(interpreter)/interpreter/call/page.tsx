import type { Metadata } from 'next';

import { RoomSlot } from '@/call/room-slot';
import { requireRole } from '@/lib/session';

export const metadata: Metadata = { title: 'Call' };

export default async function CallPage() {
  await requireRole('interpreter');
  return <RoomSlot />;
}
