import { buildShareMetadata } from '@/app/lib/shareMetadata';

export const metadata = buildShareMetadata({
  title: 'Post an Animal You Saw | ReunitePets',
  description: 'Saw a cat or a dog on its own and could not catch it? Post where and when. No name or number.',
  canonical: '/report/seen',
  index: true,
});

export default function SeenReportLayout({ children }) {
  return children;
}
