'use client';

import { useRouter } from 'next/navigation';
import { identityRoutes } from '@r2t/contracts';
import { Button } from '@r2t/ui';
import { api } from '@/shared/api/browser';

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button variant="ghost" onClick={async () => { await api.call(identityRoutes.logout); router.replace('/'); router.refresh(); }}>
      Sign out
    </Button>
  );
}
