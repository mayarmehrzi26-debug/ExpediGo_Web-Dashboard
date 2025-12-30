"use client"
import { signOut } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type React from "react"
import { useEffect, useState } from "react"
import { firebaseAuth, firebasestore } from "../services/firebase"

interface UserData {
  name: string
  email: string
  initials: string
}

export default function SidebarLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [currentUser, setCurrentUser] = useState<UserData | null>(null)
  const [loading, setLoading] = useState(true)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  useEffect(() => {
    const unsubscribe = firebaseAuth.onAuthStateChanged(async (user) => {
      if (user) {
        try {
          // Récupérer les données utilisateur depuis Firestore
          const userDocRef = doc(firebasestore, "users", user.uid)
          const userDocSnap = await getDoc(userDocRef)

          if (userDocSnap.exists()) {
            const userData = userDocSnap.data()
            setCurrentUser({
              name: userData.name || user.displayName || "Admin",
              email: user.email || "",
              initials: userData.name
                ? userData.name
                    .split(" ")
                    .map((n: string) => n[0])
                    .join("")
                    .toUpperCase()
                : user.displayName
                  ? user.displayName
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .toUpperCase()
                  : "AD",
            })
          } else {
            // Si le document n'existe pas dans Firestore, utiliser les données Firebase Auth
            setCurrentUser({
              name: user.displayName || "Admin",
              email: user.email || "",
              initials: user.displayName
                ? user.displayName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                : "AD",
            })
          }
        } catch (error) {
          console.error("Erreur lors de la récupération des données utilisateur:", error)
          // Fallback vers les données Firebase Auth en cas d'erreur
          setCurrentUser({
            name: user.displayName || "Admin",
            email: user.email || "",
            initials: user.displayName
              ? user.displayName
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
              : "AD",
          })
        }
      } else {
        setCurrentUser(null)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  // Fermer le dropdown quand on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element
      if (!target.closest(".relative")) {
        setIsDropdownOpen(false)
      }
    }

    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isDropdownOpen])

  if (loading) {
    return (
      <div className="flex h-screen bg-gradient-to-br from-[#1a103d] to-[#1a103d] text-white items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-500"></div>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-[#1a103d] to-[#1a103d] text-white">
      {/* Sidebar améliorée */}
      <aside className="w-64 bg-[#1a103d] border-r border-purple-900/30 p-6 flex flex-col gap-8">
        {/* Logo avec effet de lumière */}
        <div className="relative">
          <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-300 to-pink-300 bg-clip-text text-transparent">
            ExpediGo
          </h2>
          <div className="absolute -top-2 -left-2 w-16 h-16 bg-purple-500/10 rounded-full blur-md"></div>
        </div>

        {/* Navigation */}
        <nav className="flex flex-col gap-2">
          <NavItem
            href="/dashboard"
            active={pathname === "/dashboard"}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
                />
              </svg>
            }
            title="Dashboard"
          />

          <NavItem
            href="/utilisateurs"
            active={pathname === "/utilisateurs"}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
            }
            title="Utilisateurs"
          />

          <NavItem
            href="/mauvais-clients"
            active={pathname === "/mauvais-clients"}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
            }
            title="Mauvais clients"
          />

          <NavItem
            href="/commandes"
            active={pathname === "/commandes"}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                />
              </svg>
            }
            title="Commandes"
          />

          <NavItem
            href="/paiements"
            active={pathname === "/paiements"}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                />
              </svg>
            }
            title="Paiements"
          />

          <NavItem
            href="/tickets"
            active={pathname === "/tickets"}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z"
                />
              </svg>
            }
            title="Tickets"
          />
        </nav>
      </aside>

      {/* Main content with navbar */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top navbar */}
        <nav className="bg-[#1a103d]/80 backdrop-blur-md border-b border-purple-900/30 p-4 flex items-center justify-between">
          {/* Search bar */}
          <div className="relative w-1/3">
            <input
              type="text"
              placeholder="Rechercher..."
              className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-4 pl-10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <svg
              className="w-5 h-5 text-purple-400 absolute left-3 top-2.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>

          {/* Right side icons */}
          <div className="flex items-center space-x-6">
            {/* Notifications */}
            <button className="relative text-purple-200 hover:text-white transition-colors">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              <span className="absolute -top-1 -right-1 bg-red-500 rounded-full w-4 h-4 flex items-center justify-center text-xs">
                3
              </span>
            </button>

            {/* Messages */}
            <button className="text-purple-200 hover:text-white transition-colors">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                />
              </svg>
            </button>

            {/* Profile */}
            <div className="relative">
              <div
                className="flex items-center space-x-2 cursor-pointer"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              >
                <div className="bg-gradient-to-r from-purple-500 to-pink-500 w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold">
                  {currentUser?.initials || "AD"}
                </div>
                <span className="text-white font-medium hover:text-purple-200 transition-colors">
                  {currentUser?.name || "Admin"}
                </span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className={`h-5 w-5 text-purple-300 hover:text-white transition-all duration-200 ${isDropdownOpen ? "rotate-180" : ""}`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>

              {/* Dropdown menu */}
              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-[#2a0d4d] rounded-md shadow-lg z-50 border border-purple-900/30 animate-in fade-in-0 zoom-in-95 duration-200">
                  <div className="py-1">
                    <div className="px-4 py-2 text-sm text-purple-200 border-b border-purple-900/30">
                      {currentUser?.email}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        signOut(firebaseAuth)
                        setIsDropdownOpen(false)
                      }}
                      className="block w-full text-left px-4 py-2 text-sm text-red-300 hover:bg-red-900/20 hover:text-white transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                          />
                        </svg>
                        Déconnexion
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>

        {/* Main content */}
        <main className="flex-1 p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}

function NavItem({
  href,
  active,
  icon,
  title,
}: { href: string; active: boolean; icon: React.ReactNode; title: string }) {
  return (
    <Link href={href}>
      <div
        className={`flex items-center gap-3 p-3 rounded-lg transition-all ${active ? "bg-gradient-to-r from-purple-600/30 to-pink-600/20 border-l-4 border-purple-400 text-white" : "text-purple-200 hover:bg-purple-900/30 hover:text-white"}`}
      >
        <div className={`p-1.5 rounded-md ${active ? "bg-purple-500/20 text-purple-300" : "text-purple-400"}`}>
          {icon}
        </div>
        <span className="font-medium">{title}</span>
        {active && <div className="ml-auto w-2 h-2 bg-purple-400 rounded-full animate-pulse"></div>}
      </div>
    </Link>
  )
}
