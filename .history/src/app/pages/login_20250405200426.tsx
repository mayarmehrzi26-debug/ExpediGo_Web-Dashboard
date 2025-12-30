"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "../controllers/authController";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();

  const handleLogin = async () => {
    try {
      await signIn(email, password);
      router.push("../dashboard/");
    } catch (error) {
      alert("Login failed");
    }
  };

  return (
    <div className="p-8">
      <h2>Login</h2>
      <input placeholder="Email" onChange={e => setEmail(e.target.value)} />
      <input type="password" placeholder="Password" onChange={e => setPassword(e.target.value)} />
      <button onClick={handleLogin}>Login</button>
    </div>
  );
}
