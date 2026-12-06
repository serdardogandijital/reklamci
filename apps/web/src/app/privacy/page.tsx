export const metadata = { title: 'Privacy Policy — reklamci.ai' };

const UPDATED = '6 December 2026';

export default function Page() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-8 text-slate-800">
      <h1 className="text-2xl font-semibold">Privacy Policy</h1>
      <p className="text-sm text-slate-500">Last updated: {UPDATED} · <a className="underline" href="/gizlilik">Türkçe</a></p>
      <p>
        reklamci.ai (&quot;we&quot;) is a marketing workspace for small e-commerce businesses. The data controller is Serdar Doğan,
        Türkiye. Contact: serdardoganmarka@gmail.com
      </p>

      <h2 className="text-lg font-medium">Data we collect</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Account data: your name, e-mail address and workspace settings.</li>
        <li>
          Meta data you connect with Facebook Login: the list of Facebook Pages you manage, the profile, posts, comments, Direct
          messages and insights of the Instagram professional accounts you choose to connect, the ad accounts you choose and their
          campaign and performance data, and the access tokens needed to act on your behalf.
        </li>
        <li>Marketplace data you connect (for example Trendyol): product listings and aggregated sales totals. We do not store your customers&apos; personal data from orders.</li>
      </ul>

      <h2 className="text-lg font-medium">How we use it</h2>
      <p>
        Only to provide the features you use: the shared Inbox and replies to your customers, comment replies and auto-reply rules,
        your Instagram report card and content ideas, your ads reports and the campaign changes you make, and product listing
        improvements. We do not sell data, we do not use it for ad targeting or profiling, and we never access accounts you have not
        connected. Meta Platform Data is used in line with the Meta Platform Terms.
      </p>

      <h2 className="text-lg font-medium">Processors</h2>
      <p>
        Anthropic PBC (USA) generates AI analyses and reply suggestions from the data needed for the request; our hosting provider
        stores the data in the European Union. Access tokens and marketplace API keys are stored encrypted (AES-256-GCM).
      </p>

      <h2 className="text-lg font-medium">Retention and deletion</h2>
      <p>
        We keep data while your account is connected. When you disconnect an account in Settings, remove the app in your Facebook
        settings or send a deletion request, we delete the related tokens and data. Instructions and status:{' '}
        <a className="underline" href="/veri-silme">reklamci.ai/veri-silme</a>. You can also e-mail us to access, correct or delete your data.
      </p>

      <h2 className="text-lg font-medium">Security</h2>
      <p>Traffic is encrypted with TLS, secrets are encrypted at rest and access to production systems is limited to the operator.</p>
    </main>
  );
}
