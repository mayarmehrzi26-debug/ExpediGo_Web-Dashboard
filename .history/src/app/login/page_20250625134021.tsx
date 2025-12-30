"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FaEnvelope, FaFacebookF, FaGoogle, FaLock, FaUserShield } from 'react-icons/fa';
import { signIn } from "../controllers/authController";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await signIn(email, password);
      router.push("/dashboard");
    } catch (err: any) {
      setError("Email ou mot de passe incorrect.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-lavender-800 to-purple-900 px-4 relative">
      
      <div className="absolute top-8 left-12">
        <Image src="/logo.png" alt="Logo" width={150} height={100} />
      </div>

      <form onSubmit={handleLogin} className="bg-purple-300/30 backdrop-blur-md rounded-2xl shadow-2xl p-8 w-full max-w-md">
        
        {/* Icone admin */}
        <div className="flex justify-center mb-4">
          <FaUserShield className="text-white text-6xl" />
        </div>

        <h2 className="text-3xl text-white font-bold text-center mb-2">Connexion</h2>

        {error && <p className="text-red-400 text-sm mb-4 text-center">{error}</p>}

        {/* Email */}
        <div className="flex items-center bg-white/60 rounded-xl mb-4 px-4 py-2">
          <FaEnvelope className="text-purple-900 mr-3" />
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
        <div className="flex items-center bg-white/60 rounded-xl mb-6 px-4 py-2">
          <FaLock className="text-purple-900 mr-3" />
          <input
            type="password"
            placeholder="Mot de passe"
            className="bg-transparent w-full outline-none text-gray-800 placeholder-gray-500"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {/* Connexion */}
        <button
          type="submit"
          className="text-white w-full py-3 rounded-xl text-lg font-medium hover:opacity-90 transition"
          style={{ backgroundColor: "#3D0666" }}
        >
          Se connecter
        </button>

        {/* Ou login avec */}
        <div className="flex items-center my-6">
          <div className="flex-grow h-px bg-white/40" />
          <span className="text-white px-2 text-sm">ou se connecter avec</span>
          <div className="flex-grow h-px bg-white/40" />
        </div>

        <div className="flex justify-center space-x-6 mb-6">
          <div className="bg-purple-900 rounded-full p-3">
            <FaFacebookF className="text-white" />
          </div>
          <div className="bg-pink-600 rounded-full p-3">
            <FaGoogle className="text-white" />
          </div>
        </div>

        <p className="text-center text-sm text-white">
          Pas encore de compte ?{" "}
          <a href="/register" className="text-pink-600 font-medium hover:underline">
            S’inscrire
          </a>
        </p>
      </form>
    </div>
  );
}
