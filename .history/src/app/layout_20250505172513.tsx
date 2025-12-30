import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="bg-lavender-100">
        {children}
      </body>
    </html>
  );
}
