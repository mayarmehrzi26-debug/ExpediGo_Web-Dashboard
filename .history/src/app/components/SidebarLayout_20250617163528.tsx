"use client"
import { createUserWithEmailAndPassword } from "firebase/auth"
import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore"
import { useEffect, useState } from "react"
import SidebarLayout from "../components/SidebarLayout"
import { firebaseAuth, firebasestore } from "../services/firebase"
import { onAuthStateChanged } from "firebase/auth"

interface User {
  id: string
  name?: string
  email?: string
  role?: string
  joinDate?: string
  status?: string
  photoURL?: string
  createdAt?: any
  updatedAt?: any
}

interface NewUserForm {
  name: string
  email: string
  role: string
}

interface EditUserForm {
  name: string
  email: string
  role: string
  status: string
}

const UserAvatar = ({ name, photoURL, size = 10 }: { name?: string; photoURL?: string; size?: number }) => {
  const safeName = name || "Anonymous"
  const initials = safeName
    .split(" ")
    .filter((part) => part && part.length > 0)
    .map((part) => part[0].toUpperCase())
    .join("")
    .slice(0, 2)

  const colors = [
    "from-purple-500 to-pink-500",
    "from-blue-500 to-teal-500",
    "from-green-500 to-emerald-500",
    "from-yellow-500 to-amber-500",
    "from-red-500 to-orange-500",
    "from-indigo-500 to-blue-500",
    "from-pink-500 to-rose-500",
  ]
  const hash = safeName.split("").reduce((acc, char) => char.charCodeAt(0) + acc, 0)
  const bgGradient = colors[hash % colors.length]

  return (
    <div className={`w-${size} h-${size} rounded-full flex items-center justify-center overflow-hidden`}>
      {photoURL ? (
        <img
          src={photoURL || "/placeholder.svg"}
          alt={safeName}
          className="w-full h-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement
            target.style.display = "none"
            const fallback = target.nextElementSibling as HTMLDivElement
            if (fallback) fallback.classList.remove("hidden")
          }}
        />
      ) : null}
      <div
        className={`${photoURL ? "hidden" : ""} bg-gradient-to-r ${bgGradient} w-full h-full flex items-center justify-center text-white font-semibold`}
      >
        {initials}
      </div>
    </div>
  )
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [selectedRole, setSelectedRole] = useState<string>("")
  const [searchTerm, setSearchTerm] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isViewModalOpen, setIsViewModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)

  // Form states
  const [newUser, setNewUser] = useState<NewUserForm>({
    name: "",
    email: "",
    role: "expediteur",
  })
  const [editUser, setEditUser] = useState<EditUserForm>({
    name: "",
    email: "",
    role: "",
    status: "",
  })
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // État pour l'utilisateur connecté
  const [currentUser, setCurrentUser] = useState<User | null>(null)

  useEffect(() => {
    fetchUsers()

    // Écouter les changements d'authentification
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      if (user) {
        fetchCurrentUser(user.uid)
      } else {
        setCurrentUser(null)
      }
    })

    return () => unsubscribe()
  }, [])

  const fetchUsers = async () => {
    try {
      setLoading(true)
      setError(null)
      const snapshot = await getDocs(collection(firebasestore, "users"))
      const data = snapshot.docs.map((doc) => {
        const userData = doc.data()

        // Fonction pour formater la date Firestore
        const formatFirestoreDate = (timestamp: any) => {
          if (!timestamp) return "Date inconnue"

          try {
            let date: Date

            // Si c'est un timestamp Firestore
            if (timestamp.toDate && typeof timestamp.toDate === "function") {
              date = timestamp.toDate()
            }
            // Si c'est une string ISO (comme 2025-04-27T09:18:23.188Z)
            else if (typeof timestamp === "string") {
              date = new Date(timestamp)
            }
            // Si c'est déjà un objet Date
            else if (timestamp instanceof Date) {
              date = timestamp
            }
            // Si c'est un timestamp en millisecondes
            else if (typeof timestamp === "number") {
              date = new Date(timestamp)
            } else {
              return "Date inconnue"
            }

            // Vérifier si la date est valide
            if (isNaN(date.getTime())) {
              return "Date inconnue"
            }

            // Formater en français avec l'heure
            return date.toLocaleDateString("fr-FR", {
              year: "numeric",
              month: "long",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          } catch (error) {
            console.error("Erreur lors du formatage de la date:", error)
            return "Date inconnue"
          }
        }

        return {
          id: doc.id,
          name: userData.name || "Inconnu",
          email: userData.email || "Aucun email",
          role: userData.role || "Non défini",
          joinDate: formatFirestoreDate(userData.createdAt || userData.joinDate),
          status: userData.status || "Inactif",
          photoURL: userData.photoURL,
          createdAt: userData.createdAt,
          updatedAt: userData.updatedAt,
        }
      }) as User[]
      setUsers(data)
    } catch (err) {
      console.error("Erreur de chargement:", err)
      setError("Échec du chargement des utilisateurs")
    } finally {
      setLoading(false)
    }
  }

  const fetchCurrentUser = async (uid: string) => {
    try {
      const snapshot = await getDocs(collection(firebasestore, "users"))
      const userData = snapshot.docs.find((doc) => doc.data().id === uid || doc.id === uid)

      if (userData) {
        const data = userData.data()
        setCurrentUser({
          id: userData.id,
          name: data.name || "Utilisateur",
          email: data.email || "",
          role: data.role || "",
          joinDate: data.createdAt ? data.createdAt.toDate?.()?.toLocaleDateString("fr-FR") : "",
          status: data.status || "",
          photoURL: data.photoURL,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        })
      }
    } catch (error) {
      console.error("Erreur lors de la récupération de l'utilisateur connecté:", error)
    }
  }

  const generateStrongPassword = () => {
    const lowercase = "abcdefghijklmnopqrstuvwxyz"
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const numbers = "0123456789"
    const symbols = "!@#$%^&*"

    const getRandomChar = (str: string) => str.charAt(Math.floor(Math.random() * str.length))

    const password = [
      getRandomChar(lowercase),
      getRandomChar(uppercase),
      getRandomChar(numbers),
      getRandomChar(symbols),
    ]

    const allChars = lowercase + uppercase + numbers + symbols
    for (let i = password.length; i < 12; i++) {
      password.push(getRandomChar(allChars))
    }

    return password.sort(() => Math.random() - 0.5).join("")
  }

  const handleAddUser = async () => {
    if (!newUser.name || !newUser.email || !newUser.role) {
      setFormError("Tous les champs sont obligatoires")
      return
    }

    setIsSubmitting(true)
    setFormError(null)

    try {
      const randomPassword = generateStrongPassword()

      const userCredential = await createUserWithEmailAndPassword(firebaseAuth, newUser.email, randomPassword)

      const userId = userCredential.user.uid

      await addDoc(collection(firebasestore, "users"), {
        id: userId,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        status: "Actif",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        tempPassword: randomPassword,
      })

      await fetchUsers()

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(randomPassword)
          alert(
            `Utilisateur créé avec succès!\nMot de passe temporaire: ${randomPassword}\n\nLe mot de passe a été copié dans le presse-papier.`,
          )
        } else {
          alert(
            `Utilisateur créé avec succès!\nMot de passe temporaire: ${randomPassword}\n\nVeuillez copier ce mot de passe manuellement.`,
          )
        }
      } catch (error) {
        console.error("Erreur lors de la copie du mot de passe:", error)
        alert(
          `Utilisateur créé avec succès!\nMot de passe temporaire: ${randomPassword}\n\nVeuillez copier ce mot de passe manuellement.`,
        )
      }

      setIsAddModalOpen(false)
      setNewUser({
        name: "",
        email: "",
        role: "expediteur",
      })
    } catch (error: any) {
      console.error("Erreur lors de la création de l'utilisateur:", error)

      let errorMessage = "Une erreur est survenue"
      if (error.code === "auth/email-already-in-use") {
        errorMessage = "Cet email est déjà utilisé"
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Email invalide"
      }

      setFormError(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleViewUser = (user: User) => {
    setSelectedUser(user)
    setIsViewModalOpen(true)
  }

  const handleEditUser = (user: User) => {
    setSelectedUser(user)
    setEditUser({
      name: user.name || "",
      email: user.email || "",
      role: user.role || "",
      status: user.status || "",
    })
    setIsEditModalOpen(true)
  }

  const handleUpdateUser = async () => {
    if (!selectedUser || !editUser.name || !editUser.email || !editUser.role) {
      setFormError("Tous les champs sont obligatoires")
      return
    }

    setIsSubmitting(true)
    setFormError(null)

    try {
      const userDocRef = doc(firebasestore, "users", selectedUser.id)
      await updateDoc(userDocRef, {
        name: editUser.name,
        email: editUser.email,
        role: editUser.role,
        status: editUser.status,
        updatedAt: serverTimestamp(),
      })

      await fetchUsers()
      setIsEditModalOpen(false)
      setSelectedUser(null)
    } catch (error: any) {
      console.error("Erreur lors de la mise à jour:", error)
      setFormError("Erreur lors de la mise à jour de l'utilisateur")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteUser = (user: User) => {
    setSelectedUser(user)
    setIsDeleteModalOpen(true)
  }

  const confirmDeleteUser = async () => {
    if (!selectedUser) return

    setIsSubmitting(true)

    try {
      // Supprimer de Firestore
      const userDocRef = doc(firebasestore, "users", selectedUser.id)
      await deleteDoc(userDocRef)

      await fetchUsers()
      setIsDeleteModalOpen(false)
      setSelectedUser(null)
    } catch (error: any) {
      console.error("Erreur lors de la suppression:", error)
      alert("Erreur lors de la suppression de l'utilisateur")
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredUsers = users.filter((user) => {
    const matchesRole = selectedRole ? (user.role || "").toLowerCase() === selectedRole.toLowerCase() : true
    const matchesSearch = searchTerm
      ? (user.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (user.email || "").toLowerCase().includes(searchTerm.toLowerCase())
      : true
    return matchesRole && matchesSearch
  })

  if (loading) {
    return (
      <SidebarLayout>
        <div className="flex justify-center items-center h-full">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
        </div>
      </SidebarLayout>
    )
  }

  if (error) {
    return (
      <SidebarLayout>
        <div className="flex justify-center items-center h-full">
          <div className="text-red-400 text-center p-6 bg-red-900/20 rounded-xl">
            <svg className="w-12 h-12 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <p className="text-xl font-medium">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors"
            >
              Réessayer
            </button>
          </div>
        </div>
      </SidebarLayout>
    )
  }

  return (
    <SidebarLayout>
      {/* Affichage de l'utilisateur connecté */}
      {currentUser && (
        <div className="fixed top-4 right-4 bg-[#1e0a33] border border-purple-900/50 rounded-lg p-3 shadow-lg z-40">
          <div className="flex items-centernter space-x-3">
            <UserAvatar name={currentUser.name} photoURL={currentUser.photoURL} size={8} />
            <div>
              <p className="text-white font-medium text-sm">{currentUser.name}</p>
              <p className="text-purple-300 text-xs">{currentUser.role}</p>
            </div>
          </div>
        </div>
      )}

      <div className="p-6">
        <div className="bg-gradient-to-br from-purple-900/40 to-lavender-900/30 p-6 rounded-xl shadow-2xl">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white">Gestion des utilisateurs</h1>
              <p className="text-purple-300 mt-2">
                {filteredUsers.length} {filteredUsers.length > 1 ? "utilisateurs trouvés" : "utilisateur trouvé"}
              </p>
            </div>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-all shadow-md hover:shadow-lg flex items-center whitespace-nowrap"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nouvel utilisateur
            </button>
          </div>

          <div className="flex flex-col md:flex-row gap-4 mb-8">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Rechercher par nom ou email..."
                className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-4 pl-10 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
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

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedRole("")}
                className={`px-4 py-2 rounded-lg transition-all ${
                  !selectedRole
                    ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md"
                    : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
                }`}
              >
                Tous
              </button>
              <button
                onClick={() => setSelectedRole("admin")}
                className={`px-4 py-2 rounded-lg transition-all ${
                  selectedRole === "admin"
                    ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md"
                    : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
                }`}
              >
                Admins
              </button>
              <button
                onClick={() => setSelectedRole("expediteur")}
                className={`px-4 py-2 rounded-lg transition-all ${
                  selectedRole === "expediteur"
                    ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md"
                    : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
                }`}
              >
                Expéditeurs
              </button>
              <button
                onClick={() => setSelectedRole("livreur")}
                className={`px-4 py-2 rounded-lg transition-all ${
                  selectedRole === "livreur"
                    ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md"
                    : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
                }`}
              >
                Livreurs
              </button>
              <button
                onClick={() => setSelectedRole("destinataire")}
                className={`px-4 py-2 rounded-lg transition-all ${
                  selectedRole === "destinataire"
                    ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md"
                    : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
                }`}
              >
                Destinataires
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl shadow-lg">
            <table className="min-w-full bg-[#1e0a33] text-white rounded-xl overflow-hidden">
              <thead>
                <tr className="bg-gradient-to-r from-purple-900 to-[#4b0a7c]">
                  <th className="p-4 text-left font-semibold text-purple-100">Utilisateur</th>
                  <th className="p-4 text-left font-semibold text-purple-100">Email</th>
                  <th className="p-4 text-left font-semibold text-purple-100">Rôle</th>
                  <th className="p-4 text-left font-semibold text-purple-100">Date d'inscription</th>
                  <th className="p-4 text-left font-semibold text-purple-100">Statut</th>
                  <th className="p-4 text-left font-semibold text-purple-100">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length > 0 ? (
                  filteredUsers.map((user, index) => (
                    <tr
                      key={user.id}
                      className={`border-t border-purple-900/30 ${
                        index % 2 === 0 ? "bg-[#1e0a33]" : "bg-[#250d40]"
                      } hover:bg-[#3a1a5e] transition-all duration-200`}
                    >
                      <td className="p-4">
                        <div className="flex items-center">
                          <div className="mr-3">
                            <UserAvatar name={user.name} photoURL={user.photoURL} size={10} />
                          </div>
                          <div>
                            <div className="font-medium">{user.name}</div>
                            <div className="text-purple-300 text-sm">ID: {user.id.substring(0, 8)}...</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 truncate max-w-xs" title={user.email}>
                        {user.email}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-sm font-medium ${
                            user.role?.toLowerCase() === "admin"
                              ? "bg-purple-900/40 text-purple-300"
                              : user.role?.toLowerCase() === "livreur"
                                ? "bg-blue-900/40 text-blue-300"
                                : user.role?.toLowerCase() === "expediteur"
                                  ? "bg-green-900/40 text-green-300"
                                  : "bg-pink-900/40 text-pink-300"
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="p-4 text-purple-300 text-sm">{user.joinDate}</td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                            user.status === "Actif"
                              ? "bg-green-900/40 text-green-300"
                              : user.status === "Inactif"
                                ? "bg-red-900/40 text-red-300"
                                : "bg-yellow-900/40 text-yellow-300"
                          }`}
                        >
                          {user.status}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleViewUser(user)}
                            className="text-purple-300 hover:text-white p-1 rounded-md hover:bg-purple-900/30 transition-colors"
                            title="Voir détails"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleEditUser(user)}
                            className="text-blue-300 hover:text-white p-1 rounded-md hover:bg-blue-900/30 transition-colors"
                            title="Modifier"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user)}
                            className="text-red-300 hover:text-white p-1 rounded-md hover:bg-red-900/30 transition-colors"
                            title="Supprimer"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="p-8 text-center">
                      <div className="flex flex-col items-center justify-center text-purple-300">
                        <svg
                          className="w-16 h-16 mb-4 opacity-50"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1}
                            d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                          />
                        </svg>
                        <p className="text-xl">Aucun utilisateur trouvé</p>
                        <p className="mt-2">Essayez de modifier vos filtres ou créez un nouvel utilisateur</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal d'ajout d'utilisateur */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e0a33] rounded-xl p-6 w-full max-w-md border border-purple-900/50">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">Ajouter un nouvel utilisateur</h2>
              <button
                onClick={() => {
                  setIsAddModalOpen(false)
                  setFormError(null)
                }}
                className="text-purple-300 hover:text-white"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {formError && <div className="mb-4 p-3 bg-red-900/40 text-red-300 rounded-lg text-sm">{formError}</div>}

            <div className="space-y-4">
              <div>
                <label className="block text-purple-300 text-sm mb-1">Nom complet</label>
                <input
                  type="text"
                  className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-purple-300 text-sm mb-1">Email</label>
                <input
                  type="email"
                  className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-purple-300 text-sm mb-1">Rôle</label>
                <select
                  className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                >
                  <option value="expediteur">Expéditeur</option>
                  <option value="livreur">Livreur</option>
                  <option value="destinataire">Destinataire</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-[#2a0d4d] hover:bg-[#3a1a5e] text-white rounded-lg transition-colors"
                  disabled={isSubmitting}
                >
                  Annuler
                </button>
                <button
                  onClick={handleAddUser}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg transition-all flex items-center"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <svg
                        className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Création...
                    </>
                  ) : (
                    "Créer l'utilisateur"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de visualisation d'utilisateur */}
      {isViewModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e0a33] rounded-xl p-6 w-full max-w-lg border border-purple-900/50">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-white">Détails de l'utilisateur</h2>
              <button onClick={() => setIsViewModalOpen(false)} className="text-purple-300 hover:text-white">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-6">
              <div className="flex items-center space-x-4">
                <UserAvatar name={selectedUser.name} photoURL={selectedUser.photoURL} size={16} />
                <div>
                  <h3 className="text-lg font-semibold text-white">{selectedUser.name}</h3>
                  <p className="text-purple-300">ID: {selectedUser.id}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-purple-300 text-sm mb-1">Email</label>
                  <p className="text-white bg-[#2a0d4d] p-2 rounded-lg">{selectedUser.email}</p>
                </div>

                <div>
                  <label className="block text-purple-300 text-sm mb-1">Rôle</label>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                      selectedUser.role?.toLowerCase() === "admin"
                        ? "bg-purple-900/40 text-purple-300"
                        : selectedUser.role?.toLowerCase() === "livreur"
                          ? "bg-blue-900/40 text-blue-300"
                          : selectedUser.role?.toLowerCase() === "expediteur"
                            ? "bg-green-900/40 text-green-300"
                            : "bg-pink-900/40 text-pink-300"
                    }`}
                  >
                    {selectedUser.role}
                  </span>
                </div>

                <div>
                  <label className="block text-purple-300 text-sm mb-1">Statut</label>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                      selectedUser.status === "Actif"
                        ? "bg-green-900/40 text-green-300"
                        : selectedUser.status === "Inactif"
                          ? "bg-red-900/40 text-red-300"
                          : "bg-yellow-900/40 text-yellow-300"
                    }`}
                  >
                    {selectedUser.status}
                  </span>
                </div>

                <div>
                  <label className="block text-purple-300 text-sm mb-1">Date d'inscription</label>
                  <p className="text-white bg-[#2a0d4d] p-2 rounded-lg">{selectedUser.joinDate}</p>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="px-4 py-2 bg-[#2a0d4d] hover:bg-[#3a1a5e] text-white rounded-lg transition-colors"
                >
                  Fermer
                </button>
                <button
                  onClick={() => {
                    setIsViewModalOpen(false)
                    handleEditUser(selectedUser)
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg transition-all"
                >
                  Modifier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de modification d'utilisateur */}
      {isEditModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e0a33] rounded-xl p-6 w-full max-w-md border border-purple-900/50">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">Modifier l'utilisateur</h2>
              <button
                onClick={() => {
                  setIsEditModalOpen(false)
                  setFormError(null)
                }}
                className="text-purple-300 hover:text-white"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {formError && <div className="mb-4 p-3 bg-red-900/40 text-red-300 rounded-lg text-sm">{formError}</div>}

            <div className="space-y-4">
              <div>
                <label className="block text-purple-300 text-sm mb-1">Nom complet</label>
                <input
                  type="text"
                  className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  value={editUser.name}
                  onChange={(e) => setEditUser({ ...editUser, name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-purple-300 text-sm mb-1">Email</label>
                <input
                  type="email"
                  className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  value={editUser.email}
                  onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-purple-300 text-sm mb-1">Rôle</label>
                <select
                  className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  value={editUser.role}
                  onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
                >
                  <option value="expediteur">Expéditeur</option>
                  <option value="livreur">Livreur</option>
                  <option value="destinataire">Destinataire</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div>
                <label className="block text-purple-300 text-sm mb-1">Statut</label>
                <select
                  className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  value={editUser.status}
                  onChange={(e) => setEditUser({ ...editUser, status: e.target.value })}
                >
                  <option value="Actif">Actif</option>
                  <option value="Inactif">Inactif</option>
                  <option value="Suspendu">Suspendu</option>
                </select>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-[#2a0d4d] hover:bg-[#3a1a5e] text-white rounded-lg transition-colors"
                  disabled={isSubmitting}
                >
                  Annuler
                </button>
                <button
                  onClick={handleUpdateUser}
                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg transition-all flex items-center"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <svg
                        className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Mise à jour...
                    </>
                  ) : (
                    "Mettre à jour"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmation de suppression */}
      {isDeleteModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e0a33] rounded-xl p-6 w-full max-w-md border border-red-900/50">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-red-300">Confirmer la suppression</h2>
              <button onClick={() => setIsDeleteModalOpen(false)} className="text-purple-300 hover:text-white">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mb-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-12 h-12 bg-red-900/40 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-white font-medium">Êtes-vous sûr de vouloir supprimer cet utilisateur ?</p>
                  <p className="text-purple-300 text-sm mt-1">Cette action est irréversible.</p>
                </div>
              </div>

              <div className="bg-[#2a0d4d] p-3 rounded-lg">
                <p className="text-white font-medium">{selectedUser.name}</p>
                <p className="text-purple-300 text-sm">{selectedUser.email}</p>
                <p className="text-purple-300 text-sm">Rôle: {selectedUser.role}</p>
              </div>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 bg-[#2a0d4d] hover:bg-[#3a1a5e] text-white rounded-lg transition-colors"
                disabled={isSubmitting}
              >
                Annuler
              </button>
              <button
                onClick={confirmDeleteUser}
                className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg transition-all flex items-center"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <svg
                      className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Suppression...
                    </>
                  ) : (
                    "Supprimer"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )
}
</SidebarLayout>
  )
}
