"use client"
import { addDoc, collection, deleteDoc, doc, getDocs, updateDoc } from "firebase/firestore"
import { useEffect, useState } from "react"
import SidebarLayout from "../components/SidebarLayout"
import { firebasestore } from "../services/firebase"

interface BadClient {
  id: string
  name: string
  email: string
  phone: string
  probability: number
  detection_date: string
  last_analysis_date: string
  total_returns: number
  total_deliveries: number
  return_rate: number
  delivery_delay_avg: number
  total_spent: number
  status: "new" | "in_review" | "resolved" | "false_positive"
  assigned_admin?: string
  admin_notes?: string
  manual_reason?: string
  severity?: "low" | "medium" | "high"
  reason?: string
  notes?: string
  dateAdded?: string
}

export default function MauvaisClientsPage() {
  const [badClients, setBadClients] = useState<BadClient[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedClient, setSelectedClient] = useState<BadClient | null>(null)
  const [showActionModal, setShowActionModal] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterSeverity, setFilterSeverity] = useState("all")
  const [filterStatus, setFilterStatus] = useState("all")
  const [adminAction, setAdminAction] = useState<{
    status: BadClient["status"]
    notes: string
    reason?: string
  }>({ status: "in_review", notes: "" })

  const [newClient, setNewClient] = useState<Omit<BadClient, "id">>({
    name: "",
    email: "",
    phone: "",
    probability: 0,
    detection_date: new Date().toISOString(),
    last_analysis_date: new Date().toISOString(),
    total_returns: 0,
    total_deliveries: 0,
    return_rate: 0,
    delivery_delay_avg: 0,
    total_spent: 0,
    status: "new",
    severity: "medium",
    reason: "",
    notes: "",
  })

  const [showDeactivateModal, setShowDeactivateModal] = useState(false)
  const [deactivateReason, setDeactivateReason] = useState("")
  const [customMessage, setCustomMessage] = useState("")
  const [isDeactivating, setIsDeactivating] = useState(false)

  // Récupération des clients depuis Firestore
  const fetchBadClients = async () => {
    try {
      const querySnapshot = await getDocs(collection(firebasestore, "bad_clients"))
      const clients = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as BadClient[]

      // Tri par probabilité décroissante et date de détection
      setBadClients(
        clients.sort((a, b) => {
          if (a.status === "new" && b.status !== "new") return -1
          if (b.status === "new" && a.status !== "new") return 1
          return (
            b.probability - a.probability || new Date(b.detection_date).getTime() - new Date(a.detection_date).getTime()
          )
        }),
      )
    } catch (error) {
      console.error("Erreur de récupération:", error)
    } finally {
      setLoading(false)
    }
  }

  // Mise à jour du statut par l'admin
  const handleAdminAction = async () => {
    if (!selectedClient) return

    try {
      await updateDoc(doc(firebasestore, "bad_clients", selectedClient.id), {
        status: adminAction.status,
        admin_notes: adminAction.notes,
        manual_reason: adminAction.reason,
        assigned_admin: "admin_uid_here", // À remplacer par l'UID réel
        resolution_date: adminAction.status === "resolved" ? new Date().toISOString() : null,
      })

      setShowActionModal(false)
      fetchBadClients()
    } catch (error) {
      console.error("Erreur de mise à jour:", error)
    }
  }

  // Ajouter un nouveau client
  const addBadClient = async () => {
    try {
      await addDoc(collection(firebasestore, "bad_clients"), {
        ...newClient,
        dateAdded: new Date().toISOString(),
      })
      setShowAddModal(false)
      setNewClient({
        name: "",
        email: "",
        phone: "",
        probability: 0,
        detection_date: new Date().toISOString(),
        last_analysis_date: new Date().toISOString(),
        total_returns: 0,
        total_deliveries: 0,
        return_rate: 0,
        delivery_delay_avg: 0,
        total_spent: 0,
        status: "new",
        severity: "medium",
        reason: "",
        notes: "",
      })
      fetchBadClients()
    } catch (error) {
      console.error("Erreur d'ajout:", error)
    }
  }

  // Marquer comme faux positif
  const markAsFalsePositive = async (clientId: string) => {
    try {
      await updateDoc(doc(firebasestore, "bad_clients", clientId), {
        status: "false_positive",
        resolution_date: new Date().toISOString(),
      })
      fetchBadClients()
    } catch (error) {
      console.error("Erreur:", error)
    }
  }

  // Suppression (après vérification)
  const deleteClient = async (clientId: string) => {
    if (confirm("Confirmez la suppression de ce client problématique?")) {
      try {
        await deleteDoc(doc(firebasestore, "bad_clients", clientId))
        fetchBadClients()
      } catch (error) {
        console.error("Erreur de suppression:", error)
      }
    }
  }

  const deactivateUserAccount = async (
    clientId: string,
    email: string,
    name: string,
    reason: string,
    customMessage?: string,
  ) => {
    try {
      setIsDeactivating(true)

      const response = await fetch("/api/deactivate-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          clientName: name,
          reason,
          customMessage,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to deactivate account")
      }

      // Update local state
      setBadClients((prev) =>
        prev.map((client) =>
          client.id === clientId
            ? { ...client, status: "resolved", admin_notes: `Account deactivated: ${reason}` }
            : client,
        ),
      )

      alert(`Le compte de ${name} a été désactivé avec succès et une notification a été envoyée.`)
      setShowDeactivateModal(false)
    } catch (error) {
      console.error("Deactivation error:", error)
      alert(error instanceof Error ? error.message : "Une erreur est survenue lors de la désactivation")
    } finally {
      setIsDeactivating(false)
    }
  }

  useEffect(() => {
    fetchBadClients()
  }, [])

  const getSeverityColor = (severity: string | undefined) => {
    if (!severity) return "bg-gray-500/20 text-gray-300 border-gray-500/30"

    switch (severity) {
      case "low":
        return "bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
      case "medium":
        return "bg-orange-500/20 text-orange-300 border-orange-500/30"
      case "high":
        return "bg-red-500/20 text-red-300 border-red-500/30"
      default:
        return "bg-gray-500/20 text-gray-300 border-gray-500/30"
    }
  }

  const getStatusColor = (status: string | undefined) => {
    if (!status) return "bg-gray-500/20 text-gray-300 border-gray-500/30"

    switch (status) {
      case "active":
        return "bg-red-500/20 text-red-300 border-red-500/30"
      case "monitoring":
        return "bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
      case "resolved":
        return "bg-green-500/20 text-green-300 border-green-500/30"
      default:
        return "bg-gray-500/20 text-gray-300 border-gray-500/30"
    }
  }

  const Badge = ({ status }: { status: BadClient["status"] }) => {
    const statusMap = {
      new: { text: "Nouveau", color: "bg-red-500/20 text-red-300 border-red-500/30" },
      in_review: { text: "En revue", color: "bg-orange-500/20 text-orange-300 border-orange-500/30" },
      resolved: { text: "Résolu", color: "bg-green-500/20 text-green-300 border-green-500/30" },
      false_positive: { text: "Faux positif", color: "bg-purple-500/20 text-purple-300 border-purple-500/30" },
    }

    const statusInfo = statusMap[status] || statusMap.new // fallback to 'new' if status not found

    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium border ${statusInfo.color}`}>{statusInfo.text}</span>
    )
  }

  const StatCard = ({
    title,
    value,
    color,
    icon,
  }: { title: string; value: number; color: "red" | "orange" | "green" | "purple"; icon: string }) => {
    let colorClass = "bg-red-500/20 text-red-300" // default

    if (color === "red") colorClass = "bg-red-500/20 text-red-300"
    else if (color === "orange") colorClass = "bg-orange-500/20 text-orange-300"
    else if (color === "green") colorClass = "bg-green-500/20 text-green-300"
    else if (color === "purple") colorClass = "bg-purple-500/20 text-purple-300"

    return (
      <div className="bg-[#2a0d4d] rounded-lg p-6 border border-purple-900/30">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-purple-200 text-sm">{title}</p>
            <p className="text-2xl font-bold text-white">{value}</p>
          </div>
          <div className={`p-3 rounded-lg ${colorClass}`}>{icon}</div>
        </div>
      </div>
    )
  }

  const GearIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )

  const CrossIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  )

  const filteredClients = badClients.filter((client) => {
    const matchesSearch =
      client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (client.reason && client.reason.toLowerCase().includes(searchTerm.toLowerCase()))
    const matchesSeverity = filterSeverity === "all" || client.severity === filterSeverity
    const matchesStatus = filterStatus === "all" || client.status === filterStatus

    return matchesSearch && matchesSeverity && matchesStatus
  })

  // Helper function to format date safely
  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return "Non définie"
    try {
      return new Date(dateString).toLocaleDateString("fr-FR")
    } catch (error) {
      return "Date invalide"
    }
  }

  // Helper function to format probability safely
  const formatProbability = (probability: number | undefined) => {
    if (probability === undefined || probability === null) return 0
    return Math.max(0, Math.min(100, probability * 100)) // Ensure it's between 0-100
  }

  if (loading) {
    return (
      <SidebarLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
        </div>
      </SidebarLayout>
    )
  }

  return (
    <SidebarLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-white">Mauvais clients</h1>
            <p className="text-purple-200 mt-2">Gestion des clients problématiques</p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white px-6 py-3 rounded-lg font-medium transition-all duration-200 flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Ajouter un client
          </button>
        </div>

        {/* Filters */}
        <div className="bg-[#2a0d4d] rounded-lg p-6 border border-purple-900/30">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-purple-200 mb-2">Rechercher</label>
              <input
                type="text"
                placeholder="Nom, email ou raison..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-purple-200 mb-2">Gravité</label>
              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">Toutes</option>
                <option value="low">Faible</option>
                <option value="medium">Moyenne</option>
                <option value="high">Élevée</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-purple-200 mb-2">Statut</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">Tous</option>
                <option value="new">Nouveau</option>
                <option value="in_review">En revue</option>
                <option value="resolved">Résolu</option>
                <option value="false_positive">Faux positif</option>
              </select>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <StatCard title="Nouveaux" value={badClients.filter((c) => c.status === "new").length} color="red" icon="⚠️" />
          <StatCard
            title="En revue"
            value={badClients.filter((c) => c.status === "in_review").length}
            color="orange"
            icon="🔍"
          />
          <StatCard
            title="Résolus"
            value={badClients.filter((c) => c.status === "resolved").length}
            color="green"
            icon="✅"
          />
          <StatCard
            title="Faux positifs"
            value={badClients.filter((c) => c.status === "false_positive").length}
            color="purple"
            icon="❌"
          />
        </div>

        {/* Clients List */}
        <div className="bg-[#2a0d4d] rounded-lg border border-purple-900/30 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#1a103d] border-b border-purple-900/30">
                <tr>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Client</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Probabilité</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Retours</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Délai moyen</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Statut</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Détecté le</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredClients.map((client) => {
                  const probabilityPercent = formatProbability(client.probability)
                  return (
                    <tr key={client.id} className="border-b border-purple-900/20 hover:bg-purple-900/10">
                      <td className="py-4 px-6">
                        <div className="text-white font-medium">{client.name}</div>
                        <div className="text-purple-200 text-sm">{client.email}</div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2">
                          <div className="w-20 bg-gray-700 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full ${
                                probabilityPercent > 70
                                  ? "bg-red-500"
                                  : probabilityPercent > 40
                                    ? "bg-orange-500"
                                    : "bg-yellow-500"
                              }`}
                              style={{ width: `${probabilityPercent}%` }}
                            ></div>
                          </div>
                          <span className="text-sm text-purple-200 min-w-[45px]">{probabilityPercent.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="text-purple-200">
                          {client.total_returns || 0} / {client.total_deliveries || 0}
                          <div className="text-xs">({((client.return_rate || 0) * 100).toFixed(1)}%)</div>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-purple-200">
                        {client.delivery_delay_avg?.toFixed(1) || "0"} jours
                      </td>
                      <td className="py-4 px-6">
                        <Badge status={client.status} />
                      </td>
                      <td className="py-4 px-6 text-purple-200 text-sm">{formatDate(client.detection_date)}</td>
                      <td className="py-4 px-6">
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setSelectedClient(client)
                              setShowActionModal(true)
                            }}
                            className="text-blue-400 hover:text-blue-300"
                            title="Gérer"
                          >
                            <GearIcon />
                          </button>
                          <button
                            onClick={() => markAsFalsePositive(client.id)}
                            className="text-purple-400 hover:text-purple-300"
                            title="Faux positif"
                          >
                            <CrossIcon />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedClient(client)
                              setShowDeactivateModal(true)
                              setDeactivateReason(client.reason || "")
                            }}
                            className="text-red-400 hover:text-red-300"
                            title="Désactiver le compte"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L18.364 5.636M5.636 18.364l12.728-12.728"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {filteredClients.length === 0 && (
              <div className="text-center py-12 text-purple-200">Aucun client trouvé avec ces critères.</div>
            )}
          </div>
        </div>

        {/* Add Client Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[#2a0d4d] rounded-lg p-6 w-full max-w-md border border-purple-900/30">
              <h3 className="text-xl font-bold text-white mb-4">Ajouter un mauvais client</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Nom</label>
                  <input
                    type="text"
                    value={newClient.name}
                    onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Email</label>
                  <input
                    type="email"
                    value={newClient.email}
                    onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={newClient.phone}
                    onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Probabilité (0-1)</label>
                  <input
                    type="number"
                    min="0"
                    max="1"
                    step="0.01"
                    value={newClient.probability}
                    onChange={(e) =>
                      setNewClient({ ...newClient, probability: Number.parseFloat(e.target.value) || 0 })
                    }
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Raison</label>
                  <textarea
                    value={newClient.reason}
                    onChange={(e) => setNewClient({ ...newClient, reason: e.target.value })}
                    rows={3}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Gravité</label>
                  <select
                    value={newClient.severity}
                    onChange={(e) => setNewClient({ ...newClient, severity: e.target.value as BadClient["severity"] })}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="low">Faible</option>
                    <option value="medium">Moyenne</option>
                    <option value="high">Élevée</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Notes</label>
                  <textarea
                    value={newClient.notes}
                    onChange={(e) => setNewClient({ ...newClient, notes: e.target.value })}
                    rows={2}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-purple-200 hover:text-white transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={addBadClient}
                  className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white px-4 py-2 rounded-lg transition-all duration-200"
                >
                  Ajouter
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Client Details Modal */}
        {selectedClient && showActionModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[#2a0d4d] rounded-lg p-6 w-full max-w-lg border border-purple-900/30">
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-bold text-white">Détails du client</h3>
                <button
                  onClick={() => setShowActionModal(false)}
                  className="text-purple-400 hover:text-white transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Nom</label>
                  <p className="text-white">{selectedClient.name}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Contact</label>
                  <p className="text-white">{selectedClient.email}</p>
                  <p className="text-purple-200 text-sm">{selectedClient.phone}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Probabilité</label>
                  <p className="text-white">{formatProbability(selectedClient.probability).toFixed(1)}%</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Raison</label>
                  <p className="text-white">{selectedClient.reason || "Non spécifiée"}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">Gravité</label>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium border ${getSeverityColor(selectedClient.severity || "medium")}`}
                    >
                      {selectedClient.severity === "low"
                        ? "Faible"
                        : selectedClient.severity === "medium"
                          ? "Moyenne"
                          : "Élevée"}
                    </span>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">Statut</label>
                    <Badge status={selectedClient.status} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Date de détection</label>
                  <p className="text-white">{formatDate(selectedClient.detection_date)}</p>
                </div>
                {selectedClient.admin_notes && (
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">Notes</label>
                    <p className="text-white">{selectedClient.admin_notes}</p>
                  </div>
                )}
              </div>

              {/* Action Form */}
              <div className="mt-6 pt-6 border-t border-purple-900/30">
                <h4 className="text-lg font-semibold text-white mb-4">Actions administratives</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">Statut</label>
                    <select
                      value={adminAction.status}
                      onChange={(e) =>
                        setAdminAction({ ...adminAction, status: e.target.value as BadClient["status"] })
                      }
                      className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white"
                    >
                      <option value="in_review">En revue</option>
                      <option value="resolved">Résolu</option>
                      <option value="false_positive">Faux positif</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">
                      Raison manuelle (optionnel)
                    </label>
                    <input
                      type="text"
                      value={adminAction.reason || ""}
                      onChange={(e) => setAdminAction({ ...adminAction, reason: e.target.value })}
                      className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">Notes internes</label>
                    <textarea
                      value={adminAction.notes}
                      onChange={(e) => setAdminAction({ ...adminAction, notes: e.target.value })}
                      rows={3}
                      className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 mt-6">
                  <button
                    onClick={() => setShowActionModal(false)}
                    className="px-4 py-2 text-purple-200 hover:text-white"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={handleAdminAction}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg"
                  >
                    Appliquer
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Deactivate Account Modal */}
        {showDeactivateModal && selectedClient && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[#2a0d4d] rounded-lg p-6 w-full max-w-lg border border-purple-900/30">
              <h3 className="text-xl font-bold text-white mb-4">Désactiver le compte de {selectedClient.name}</h3>

              <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-4 mb-4">
                <div className="flex items-center gap-2 text-red-300 mb-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                    />
                  </svg>
                  <span className="font-medium">Action irréversible</span>
                </div>
                <p className="text-red-200 text-sm">
                  Cette action désactivera définitivement le compte de l'utilisateur et lui enverra un email
                  d'information.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Email du client</label>
                  <p className="text-white bg-[#1a103d] rounded-lg py-2 px-3 border border-purple-900/50">
                    {selectedClient.email}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Raison de la désactivation *</label>
                  <textarea
                    value={deactivateReason}
                    onChange={(e) => setDeactivateReason(e.target.value)}
                    placeholder="Ex: Retours abusifs, comportement frauduleux..."
                    rows={3}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">
                    Message personnalisé (optionnel)
                  </label>
                  <textarea
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder="Message supplémentaire à inclure dans l'email..."
                    rows={4}
                    className="w-full bg-[#1a103d] border border-purple-900/50 rounded-lg py-2 px-3 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <p className="text-purple-300 text-xs mt-1">Si vide, un message par défaut sera utilisé</p>
                </div>

                <div className="bg-purple-900/20 border border-purple-500/30 rounded-lg p-3">
                  <p className="text-purple-200 text-sm">
                    <strong>Aperçu de l'email :</strong>
                    <br />
                    "Votre compte a été temporairement désactivé en raison de : {deactivateReason || "[raison]"}.
                    {customMessage && (
                      <>
                        <br />
                        <br />
                        {customMessage}
                      </>
                    )}
                    <br />
                    <br />
                    Veuillez contacter notre service client pour plus d'informations."
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowDeactivateModal(false)
                    setDeactivateReason("")
                    setCustomMessage("")
                  }}
                  className="px-4 py-2 text-purple-200 hover:text-white transition-colors"
                  disabled={isDeactivating}
                >
                  Annuler
                </button>
                <button
                  onClick={() => {
                    if (!deactivateReason.trim()) {
                      alert("Veuillez spécifier une raison pour la désactivation")
                      return
                    }
                    if (confirm(`Êtes-vous sûr de vouloir désactiver le compte de ${selectedClient.name} ?`)) {
                      deactivateUserAccount(
                        selectedClient.id,
                        selectedClient.email,
                        selectedClient.name,
                        deactivateReason,
                        customMessage,
                      )
                    }
                  }}
                  className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white px-4 py-2 rounded-lg transition-all duration-200 flex items-center gap-2"
                  disabled={isDeactivating}
                >
                  {isDeactivating ? (
                    <>
                      <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                      <span>Désactivation...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L18.364 5.636M5.636 18.364l12.728-12.728"
                        />
                      </svg>
                      <span>Désactiver le compte</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </SidebarLayout>
  )
}
