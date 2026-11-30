import { Link, Outlet, useSearchParams } from 'react-router';

export default function AppLayout() {
  const [search] = useSearchParams();
  const entryPath = import.meta.env.DEV && search.get('mock') === '1' ? '/?mock=1' : '/';
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-6">
          <Link to={entryPath} className="text-lg font-bold text-indigo-600">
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
