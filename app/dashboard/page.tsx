import { redirect } from 'next/navigation';

// /dashboard is now a thin redirect to /proposals/new — that page is the unified home,
// showing all proposal entry methods + Build Template. The /dashboard URL is preserved
// (not deleted) so middleware post-login redirects, login/signup pages, e2e tests, and
// the PortalHeader "Home" button all keep working without edits.
export default function DashboardPage() {
  redirect('/proposals/new');
}
