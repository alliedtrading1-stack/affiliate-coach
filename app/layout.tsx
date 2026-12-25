export const metadata = { title: 'Affiliate coach', robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body style={{ margin: 0, background: '#f6f3ee', color: '#2b2622', font: '16px/1.5 system-ui, sans-serif' }}>{children}</body></html>;
}
