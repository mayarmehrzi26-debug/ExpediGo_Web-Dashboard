"use client";

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { signUp } from '../services/auth';

export default function Register() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await signUp(email, password, name);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] p-4">
      <form
        onSubmit={handleRegister}
        className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md"
      >
        <h2 className="text-3xl font-semibold text-[#0055A4] mb-6 text-center">Créer un compte</h2>

        {error && <p className="text-red-500 mb-4">{error}</p>}

        <input
          type="text"
          placeholder="Nom complet"
          className="mb-4 p-3 border border-gray-300 rounded-lg w-full focus:outline-none focus:border-[#0055A4]"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          type="email"
          placeholder="Adresse email"
          className="mb-4 p-3 border border-gray-300 rounded-lg w-full focus:outline-none focus:border-[#0055A4]"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          placeholder="Mot de passe"
          className="mb-6 p-3 border border-gray-300 rounded-lg w-full focus:outline-none focus:border-[#0055A4]"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="submit"
          className="bg-[#0055A4] text-white font-medium py-3 px-4 rounded-lg w-full hover:bg-[#003f82] transition"
        >
          S’inscrire
        </button>
      </form>
    </div>
  );
}
