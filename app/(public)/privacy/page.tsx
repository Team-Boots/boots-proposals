import { BRAND } from '@/config/brand';

export const metadata = {
  title: `Privacy Policy | ${BRAND.companyShort}`,
};

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <h1 className="text-3xl font-bold text-[var(--navy)] mb-2">Privacy Policy</h1>
      <p className="text-sm text-gray-400 mb-10">Last updated: February 15, 2026</p>

      <div className="prose prose-gray max-w-none space-y-6 text-[15px] leading-relaxed text-gray-700">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">1. Information We Collect</h2>
          <p>
            When you create an account, we collect your name, email address, and organization name.
            When you use the platform, we store the proposals, contracts, and client information you create.
            We also collect usage data such as page views, feature usage, and error logs to improve the service.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">2. How We Use Your Information</h2>
          <p>We use your information to:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Provide and maintain the {BRAND.companyShort} platform</li>
            <li>Generate proposals and contracts using AI on your behalf</li>
            <li>Send transactional emails (account verification, password resets)</li>
            <li>Improve the service and fix issues</li>
          </ul>
          <p className="mt-3">
            We do <strong>not</strong> sell your personal data or share it with third-party advertisers.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">3. AI-Generated Content</h2>
          <p>
            Proposals and contracts are generated using third-party AI services (Anthropic Claude).
            The content you provide (project notes, client details) is sent to the AI provider to generate documents.
            We do not use your business data to train AI models. Generated content is stored in your account
            and is accessible only to members of your organization.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">4. Data Storage &amp; Security</h2>
          <p>
            Your data is stored in Supabase (hosted on AWS in the US). We use row-level security policies
            to ensure that each organization can only access its own data. All connections use TLS encryption.
            Passwords are hashed and never stored in plaintext.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">5. Data Retention</h2>
          <p>
            Your account data is retained as long as your account is active. If you delete your account,
            we will delete your personal data and organization data within 30 days. Anonymized usage
            analytics may be retained indefinitely.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">6. Third-Party Services</h2>
          <p>We use the following third-party services:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Supabase</strong> &mdash; Authentication and database</li>
            <li><strong>Vercel</strong> &mdash; Application hosting</li>
            <li><strong>Anthropic (Claude)</strong> &mdash; AI content generation</li>
            <li><strong>Stripe</strong> &mdash; Payment processing (when applicable)</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">7. Your Rights</h2>
          <p>You can:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Access and export your data at any time through the platform</li>
            <li>Update or correct your account information in Settings</li>
            <li>Request deletion of your account and data by contacting us</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 mt-8 mb-3">8. Contact</h2>
          <p>
            For privacy questions or data requests, contact us at{' '}
            <a href="mailto:damara@bootsagentai.com" className="text-[var(--navy)] underline">
              damara@bootsagentai.com
            </a>
            .
          </p>
        </section>

        <p className="text-sm text-gray-400 mt-12">
          {BRAND.companyName} &middot; {BRAND.locationFull}
        </p>
      </div>
    </div>
  );
}
