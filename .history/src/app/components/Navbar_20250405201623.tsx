'use client';
import Link from 'next/link';

export default function Navbar() {
  return (
    <nav className="bg-gray-900 text-white px-4 py-3 shadow-md">
      <div className="container mx-auto flex justify-between items-center">
        <Link href="/" className="text-xl font-bold">
          MonDashboard
        </Link>

        <div className="space-x-4">
          <Link href="/login" className="hover:underline">
            Se connecter
          </Link>
          <Link href="/register" className="hover:underline">
            S’inscrire
          </Link>
          <Link href="/dashboard" className="hover:underline">
            Dashboard
          </Link>
        </div>
      </div>
    </nav>
  );
}
