'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { messagingRoutes, withParams } from '@r2t/contracts';
import { Button } from '@r2t/ui';
import { api } from '@/shared/api/browser';

/** Opens (or starts) the conversation for an application. */
export function MessageButton({ applicationId, label = 'Message' }: { applicationId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    try {
      const { id } = await api.call(withParams(messagingRoutes.openForApplication, { applicationId }));
      router.push(`/messages/${id}`);
    } catch {
      setBusy(false);
    }
  }
  return <Button type="button" variant="outline" className="px-4 py-2 text-sm" loading={busy} onClick={open}>{label}</Button>;
}
