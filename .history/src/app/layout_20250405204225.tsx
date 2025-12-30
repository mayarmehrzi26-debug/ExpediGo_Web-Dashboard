import Navbar from '../app/components/Navbar'; // ajuste selon ton chemin
import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx}',
    './src/components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
">
        <Navbar /> {/* ici la navbar globale */}
        {children}
      </body>
    </html>
  );
}
