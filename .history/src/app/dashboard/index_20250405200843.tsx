import AuthGuard from '@/../components/AuthGuard';
import Navbar from '@/components/Navbar';

export default function Dashboard() {
  return (
    <AuthGuard>
      <Navbar />
      <div className="p-10">
        <h1 className="text-3xl font-bold">Bienvenue sur le Dashboard</h1>
      </div>
    </AuthGuard>
  );
}
