import PortalHeader from '@/components/PortalHeader';
import ProposalEditor from '@/components/ProposalEditor';

export default function NewProposalPage() {
  return (
    <>
      <PortalHeader activeTab="proposals" />
      <ProposalEditor />
    </>
  );
}
