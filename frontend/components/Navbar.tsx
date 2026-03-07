import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';

export default function Navbar() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem('token'));
  }, [router.pathname]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  return (
    <nav className="bg-surface border-b border-border px-4 py-3">
      <div className="container mx-auto flex items-center justify-between">
        <Link href="/" className="text-xl font-bold text-primary">
          🎥 StreamSphere
        </Link>
        <div className="flex items-center gap-4">
          <Link href="/" className="text-sm hover:text-primary">Home</Link>
          {isLoggedIn ? (
            <>
              <Link href="/dashboard" className="text-sm hover:text-primary">Dashboard</Link>
              <button onClick={handleLogout} className="text-sm hover:text-primary">Logout</button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm hover:text-primary">Login</Link>
              <Link href="/register" className="bg-primary text-white px-4 py-1 rounded text-sm hover:bg-opacity-90">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
