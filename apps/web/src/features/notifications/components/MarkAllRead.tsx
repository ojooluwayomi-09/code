'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { notificationRoutes } from '@r2t/contracts';
import { api } from '@/shared/api/browser';

/** Opening the notifications page marks everything read (the bell count clears on the next page). */
export function MarkAllRead({ unread }: { unread: number }) {
  const router = useRouter();
  useEffect(() => {
    if (unread === 0) return;
    void api.call(notificationRoutes.markAllRead).then(() => router.refresh()).catch(() => undefined);
  }, [unread, router]);
  return null;
}
