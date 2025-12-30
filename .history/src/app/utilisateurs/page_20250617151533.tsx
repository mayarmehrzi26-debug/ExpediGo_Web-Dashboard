"use client"
import { createUserWithEmailAndPassword } from "firebase/auth"
import { addDoc, collection, getDocs, serverTimestamp, doc, updateDoc, deleteDoc } from "firebase/firestore"
import { useEffect, useState } from "react"
import SidebarLayout from "../components/SidebarLayout"
import { firebaseAuth, firebasestore } from "../services/firebase"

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

  useEffect(() => {
    fetchUsers()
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
            if (timestamp.toDate && typeof timestamp.toDate === 'function') {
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
            }
            else {
              return "Date inconnue"
            }

            // Vérifier si la date est valide
            if (isNaN(date.getTime())) {
              return "Date inconnue"
            }

            // Formater en français avec l'heure
            return date.toLocaleDateString("fr-FR", {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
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

      navigator.clipboard.writeText(randomPassword)
      alert(
        `Utilisateur créé avec succès!\nMot de passe temporaire: ${randomPassword}\n\nLe mot de passe a été copié dans le presse-papier.`,
      )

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

