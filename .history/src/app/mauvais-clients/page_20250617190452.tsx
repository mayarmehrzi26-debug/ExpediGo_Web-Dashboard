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
  probability: number  // Probabilité de détection (0-1)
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
}

export default function MauvaisClientsPage() {
  const [badClients, setBadClients] = useState<BadClient[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedClient, setSelectedClient] = useState<BadClient | null>(null)
  const [showActionModal, setShowActionModal] = useState(false)
  const [adminAction, setAdminAction] = useState<{
    status: BadClient["status"]
    notes: string
    reason?: string
  }>({ status: "in_review", notes: "" })

  // Récupération des clients depuis Firestore
  const fetchBadClients = async () => {
    try {
      const querySnapshot = await getDocs(collection(firebasestore, "bad_clients"))
      const clients = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as BadClient[]
      
      // Tri par probabilité décroissante et date de détection
      setBadClients(clients.sort((a, b) => {
        if (a.status === "new" && b.status !== "new") return -1
        if (b.status === "new" && a.status !== "new") return 1
        return b.probability - a.probability || 
               new Date(b.detection_date).getTime() - new Date(a.detection_date).getTime()
      }))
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
        resolution_date: adminAction.status === "resolved" ? new Date().toISOString() : null
      }
      
      setShowActionModal(false)
      fetchBadClients()
    } catch (error) {
      console.error("Erreur de mise à jour:", error)
    }
  }

  // Marquer comme faux positif
  const markAsFalsePositive = async (clientId: string) => {
    try {
      await updateDoc(doc(firebasestore, "bad_clients", clientId), {
        status: "false_positive",
        resolution_date: new Date().toISOString()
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

  useEffect(() => { fetchBadClients() }, [])

  const getSeverityColor = (severity: string) => {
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

  const getStatusColor = (status: string) => {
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

  const filteredClients = badClients.filter((client) => {
    const matchesSearch =
      client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.reason.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesSeverity = filterSeverity === "all" || client.severity === filterSeverity
    const matchesStatus = filterStatus === "all" || client.status === filterStatus

    return matchesSearch && matchesSeverity && matchesStatus
  })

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
                <option value="active">Actif</option>
                <option value="monitoring">Surveillance</option>
                <option value="resolved">Résolu</option>
              </select>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-[#2a0d4d] rounded-lg p-6 border border-purple-900/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-200 text-sm">Total</p>
                <p className="text-2xl font-bold text-white">{badClients.length}</p>
              </div>
              <div className="bg-red-500/20 p-3 rounded-lg">
                <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z"
                  />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-[#2a0d4d] rounded-lg p-6 border border-purple-900/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-200 text-sm">Actifs</p>
                <p className="text-2xl font-bold text-white">
                  {badClients.filter((c) => c.status === "active").length}
                </p>
              </div>
              <div className="bg-red-500/20 p-3 rounded-lg">
                <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-[#2a0d4d] rounded-lg p-6 border border-purple-900/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-200 text-sm">Surveillance</p>
                <p className="text-2xl font-bold text-white">
                  {badClients.filter((c) => c.status === "monitoring").length}
                </p>
              </div>
              <div className="bg-yellow-500/20 p-3 rounded-lg">
                <svg className="w-6 h-6 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
              </div>
            </div>
          </div>
          <div className="bg-[#2a0d4d] rounded-lg p-6 border border-purple-900/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-200 text-sm">Résolus</p>
                <p className="text-2xl font-bold text-white">
                  {badClients.filter((c) => c.status === "resolved").length}
                </p>
              </div>
              <div className="bg-green-500/20 p-3 rounded-lg">
                <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Clients List */}
        <div className="bg-[#2a0d4d] rounded-lg border border-purple-900/30 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#1a103d] border-b border-purple-900/30">
                <tr>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Client</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Contact</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Raison</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Gravité</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Statut</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Date</th>
                  <th className="text-left py-4 px-6 text-purple-200 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredClients.map((client) => (
                  <tr key={client.id} className="border-b border-purple-900/20 hover:bg-purple-900/10">
                    <td className="py-4 px-6">
                      <div className="text-white font-medium">{client.name}</div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="text-purple-200 text-sm">{client.email}</div>
                      <div className="text-purple-300 text-xs">{client.phone}</div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="text-purple-200 text-sm max-w-xs truncate" title={client.reason}>
                        {client.reason}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium border ${getSeverityColor(client.severity)}`}
                      >
                        {client.severity === "low" ? "Faible" : client.severity === "medium" ? "Moyenne" : "Élevée"}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <select
                        value={client.status}
                        onChange={(e) => updateClientStatus(client.id, e.target.value as BadClient["status"])}
                        className={`px-2 py-1 rounded-full text-xs font-medium border bg-transparent ${getStatusColor(client.status)}`}
                      >
                        <option value="active">Actif</option>
                        <option value="monitoring">Surveillance</option>
                        <option value="resolved">Résolu</option>
                      </select>
                    </td>
                    <td className="py-4 px-6 text-purple-200 text-sm">
                      {new Date(client.dateAdded).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedClient(client)}
                          className="text-purple-400 hover:text-purple-300 transition-colors"
                          title="Voir détails"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                          onClick={() => deleteClient(client.id)}
                          className="text-red-400 hover:text-red-300 transition-colors"
                          title="Supprimer"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                ))}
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
        {selectedClient && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[#2a0d4d] rounded-lg p-6 w-full max-w-lg border border-purple-900/30">
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-bold text-white">Détails du client</h3>
                <button
                  onClick={() => setSelectedClient(null)}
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
                  <label className="block text-sm font-medium text-purple-200 mb-1">Raison</label>
                  <p className="text-white">{selectedClient.reason}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">Gravité</label>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium border ${getSeverityColor(selectedClient.severity)}`}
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
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(selectedClient.status)}`}
                    >
                      {selectedClient.status === "active"
                        ? "Actif"
                        : selectedClient.status === "monitoring"
                          ? "Surveillance"
                          : "Résolu"}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">Date d'ajout</label>
                  <p className="text-white">{new Date(selectedClient.dateAdded).toLocaleDateString("fr-FR")}</p>
                </div>
                {selectedClient.notes && (
                  <div>
                    <label className="block text-sm font-medium text-purple-200 mb-1">Notes</label>
                    <p className="text-white">{selectedClient.notes}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </SidebarLayout>
  )
}
