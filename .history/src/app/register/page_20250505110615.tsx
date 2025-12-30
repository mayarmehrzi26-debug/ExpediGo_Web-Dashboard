"use client";

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FaEnvelope, FaFacebookF, FaGoogle, FaLock, FaUser } from 'react-icons/fa';
import { signUp } from '../services/auth';

export default function Register() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    try {
      await signUp(email, password, name);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-lavender-800 to-purple-900 px-4">
      <form onSubmit={handleRegister} className="bg-purple-300/30 backdrop-blur-md rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <h2 className="text-3xl text-white font-bold text-center mb-2">Créer un compte</h2>
        <p className="text-white text-sm text-center mb-6">Rejoignez la meilleure société de livraison</p>

        {error && <p className="text-red-400 text-sm mb-4 text-center">{error}</p>}

        {/* Nom */}
        <div className="flex items-center bg-white/60 rounded-xl mb-4 px-4 py-2">
          <FaUser className="text-purple-700 mr-3" />
          <input
            type="text"
            placeholder="Nom complet"
            className="bg-transparent w-full outline-none text-gray-800 placeholder-gray-500"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {/* Email */}
        <div className="flex items-center bg-white/60 rounded-xl mb-4 px-4 py-2">
          <FaEnvelope className="text-purple-700 mr-3" />
          <input
            type="email"
            placeholder="Email"
            className="bg-transparent w-full outline-none text-gray-800 placeholder-gray-500"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        {/* Mot de passe */}
        <div className="flex items-center bg-white/60 rounded-xl mb-4 px-4 py-2">
          <FaLock className="text-purple-700 mr-3" />
          <input
            type="password"
            placeholder="Mot de passe (6 caractères min)"
            className="bg-transparent w-full outline-none text-gray-800 placeholder-gray-500"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {/* Confirmation */}
        <div className="flex items-center bg-white/60 rounded-xl mb-6 px-4 py-2">
          <FaLock className="text-purple-700 mr-3" />
          <input
            type="password"
            placeholder="Confirmer le mot de passe"
            className="bg-transparent w-full outline-none text-gray-800 placeholder-gray-500"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>

        {/* S’inscrire */}
        <button
          type="submit"
          className="bg-purple-800 text-white w-full py-3 rounded-xl text-lg font-medium hover:bg-purple-900 transition"
        >
          S’inscrire
        </button>

        {/* Ou s’inscrire avec */}
        <div className="flex items-center my-6">
          <div className="flex-grow h-px bg-white/40" />
          <span className="text-white px-2 text-sm">ou s'inscrire avec</span>
          <div className="flex-grow h-px bg-white/40" />
        </div>

        <div className="flex justify-center space-x-6 mb-6">
          <div className="bg-purple-900 rounded-full p-3">
            <FaFacebookF className="text-white" />
          </div>
          <div className="bg-pink-500 rounded-full p-3">
            <FaGoogle className="text-white" />
          </div>
        </div>

        <p className="text-center text-sm text-white">
          Déjà un compte ?{' '}
          <a href="/login" className="text-pink-400 font-medium hover:underline">
            Se connecter
          </a>
        </p>
      </form>
    </div>
  );
} 
je veux mettre ce couleur pour le bouton s'incriire 3D0666
 