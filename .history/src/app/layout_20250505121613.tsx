import Navbar from '../app/components/Navbar'; // ajuste selon ton chemin
import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="bg-gray-100"> 
       <Navbar /> {/* ici la navbar globale */}
        {children}
      </body>
    </html>
  );
}
