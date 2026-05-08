import { redirect } from 'next/navigation';
import PortalHeader from '@/components/PortalHeader';
import { requireSession } from '@/lib/auth-helpers';
import { UploadClient } from './UploadClient';
import UploadSkillChip from './UploadSkillChip';

export const dynamic = 'force-dynamic';

export default async function UploadDocsPage() {
  if (process.env.NEXT_PUBLIC_BOOTS_UPLOAD_DOCS_ENABLED !== 'true') {
    redirect('/proposals/new');
  }

  const ctx = await requireSession();
  if (ctx instanceof Response) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="proposals" />
      <main className="mx-auto max-w-[920px] px-7 pb-20 pt-7">
        <UploadSkillChip />
        <UploadClient />
      </main>
    </div>
  );
}
