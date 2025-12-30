import Link from "next/link";

export default function Home() {
  return (
    <div className="grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20 font-[family-name:var(--font-geist-sans)]">
      <main className="flex flex-col gap-[32px] row-start-2 items-center sm:items-start">
        <div className=""bg-red-500 text-white p-10"">
          <h1>Bienvenue sur le Dashboard</h1>
          <Link href="/login" className="text-blue-600 underline hover:text-blue-800">
            Se connecter
          </Link>
        </div>
      </main>
    </div>
  );
}
