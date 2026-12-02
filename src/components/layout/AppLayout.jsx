import { Link, Outlet, useSearchParams } from 'react-router';

export default function AppLayout() {
  const [search] = useSearchParams();
  const entryPath = import.meta.env.DEV && search.get('mock') === '1' ? '/?mock=1' : '/';
  return (
    <div className="min-h-screen bg-(--color-background) text-(color:--color-text)">
      <header className="border-b border-(--color-border) bg-(--color-surface)">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-6">
          <Link to={entryPath} className="text-lg font-bold text-(color:--color-link)">
            Sona
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  );
}
