import FigmaImage from '@/components/FigmaImage';
import clayHome from '@/assets/figma-icons/home.png';
import { Link, useSearchParams } from 'react-router';

export default function NotFoundPage() {
  const [search] = useSearchParams();
  const entryPath = import.meta.env.DEV && search.get('mock') === '1' ? '/?mock=1' : '/';
  return (
    <section className="space-y-4 text-center">
      <p className="text-5xl font-bold text-(color:--color-accent)">404</p>
      <h1 className="text-xl font-semibold">페이지를 찾을 수 없습니다</h1>
      <Link to={entryPath} className="review-return-home sona-clay mx-auto">
        <FigmaImage src={clayHome} alt="" width={28} height={28} />
        홈으로 돌아가기
      </Link>
    </section>
  );
}
