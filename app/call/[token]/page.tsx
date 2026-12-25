/** The page behind her call link. It shows her name, one button, and nothing about her work: the link may be passed on by mistake. */
import type { Metadata, Viewport } from 'next';
import { callOf } from '../../../lib/call.ts';
import { deps } from '../../../lib/deps.ts';
import { PAGE, fillNamed, type Lang } from '../../../lib/texts.ts';
import { Talk } from './talk.tsx';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Posheri', description: 'Hafte ki 5 minute ki call', robots: { index: false, follow: false } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fbf6f0' };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const x = await callOf(deps(), (await params).token), lang: Lang = x?.m.lang || 'roman';
  const words = Object.fromEntries(Object.entries(PAGE).map(([k, t]) => [k, k === 'hello' ? fillNamed(t[lang], x?.m.name || '') : t[lang]])) as Record<keyof typeof PAGE, string>;
  return <Talk token={(await params).token} words={words} open={Boolean(x?.open)} lang={lang} />;
}
