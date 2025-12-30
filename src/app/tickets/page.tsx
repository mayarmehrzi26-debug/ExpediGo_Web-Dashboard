"use client";
import { collection,doc, getDoc, getDocs, Timestamp, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import SidebarLayout from "../components/SidebarLayout";
import { firebasestore } from "../services/firebase";

interface Ticket {
  id: string;
  type?: string;
  description?: string;
  date?: Timestamp | string;
  userId?: string;
    user?: string;

  userName?: string;
  status?: string;
  bordereau?: string;
  priority?: string;
  response?: string;
  imageUrl?: string; 
}
const sendNotification = async (userId: string, title: string, body: string) => {
  try {
    const response = await fetch('/api/send-notification', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId,
        title,
        body,
        data: {
          type: 'ticket_response',
          timestamp: new Date().toISOString()
        }
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Notification error:', errorData);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Failed to send notification:', error);
    return false;
  }
};
const formatDate = (date: Timestamp | string | undefined): string => {
  if (!date) return "Date inconnue";
  if (typeof date === 'string') return date;
  
  try {
    const jsDate = date.toDate();
    return jsDate.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    console.error("Erreur de formatage de date:", error);
    return "Date invalide";
  }
};

const PriorityBadge = ({ priority }: { priority?: string }) => {
  if (!priority) return null;
  
  return (
    <span className={`ml-2 px-2 py-1 rounded-full text-xs ${
      priority === 'Haute' ? 'bg-red-900/40 text-red-300' :
      priority === 'Moyenne' ? 'bg-yellow-900/40 text-yellow-300' :
      'bg-green-900/40 text-green-300'
    }`}>
      {priority}
    </span>
  );
};

export default function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [responseText, setResponseText] = useState("");
  const [isResponding, setIsResponding] = useState(false);

  useEffect(() => {
    fetchTickets();
  }, []);

const fetchTickets = async () => {
  try {
    setLoading(true);
    setError(null);
    const snapshot = await getDocs(collection(firebasestore, "tickets"));
    const ticketsData = await Promise.all(
      snapshot.docs.map(async (ticketDoc) => {
        const ticketData = ticketDoc.data();
        let userName = "Anonyme";
        
        if (ticketData.userId) {
          try {
            const userRef = doc(firebasestore, "users", ticketData.userId);
            const userDoc = await getDoc(userRef);
            if (userDoc.exists()) {
              userName = userDoc.data().name || userDoc.data().displayName || "Utilisateur";
            }
          } catch (error) {
            console.error("Erreur lors de la récupération de l'utilisateur:", error);
          }
        }

        return {
          id: ticketDoc.id,
          type: ticketData.type || "Non spécifié",
          description: ticketData.description || "Aucune description",
          date: ticketData.createdAt || "Date inconnue",
          userId: ticketData.userId || "",
          userName,
          user: userName,
          status: ticketData.status || "Non traité",
          bordereau: ticketData.bordereau || "N/A",
          response: ticketData.response || "",
          imageUrl: ticketData.imageUrl || null // Ajoutez cette ligne
        } as Ticket;
      })
    );
    
    setTickets(ticketsData);
  } catch (err) {
    console.error("Erreur de chargement:", err);
    setError("Échec du chargement des tickets");
  } finally {
    setLoading(false);
  }
};
  const handleOpenTicket = async (ticket: Ticket) => {
    try {
      if (ticket.status === "Non traité") {
        await updateDoc(doc(firebasestore, "tickets", ticket.id), {
          status: "Ouvert",
          updatedAt: Timestamp.now()
        });
        fetchTickets();
      }
      setSelectedTicket(ticket);
      setResponseText(ticket.response || "");
    } catch (err) {
      console.error("Erreur lors de l'ouverture du ticket:", err);
      setError("Échec de la mise à jour du ticket");
    }
  };

const handleRespond = async () => {
  if (!selectedTicket || !responseText.trim()) return;

  try {
    setIsResponding(true);
    
    // Mettre à jour le ticket
    await updateDoc(doc(firebasestore, "tickets", selectedTicket.id), {
      status: "En cours",
      response: responseText,
      updatedAt: Timestamp.now()
    });

    // Envoyer la notification
    const notificationSent = await sendNotification(
      selectedTicket.userId, // L'ID de l'utilisateur
      "Réponse à votre ticket",
      `Votre ticket a reçu une réponse: "${responseText.substring(0, 50)}..."`
    );

    if (!notificationSent) {
      console.warn("La notification n'a pas pu être envoyée");
    }

    fetchTickets();
    setSelectedTicket(null);
    setResponseText("");
  } catch (err) {
    console.error("Erreur lors de la réponse:", err);
    setError("Échec de l'envoi de la réponse");
  } finally {
    setIsResponding(false);
  }
};

  const handleCloseTicket = async () => {
    if (!selectedTicket) return;

    try {
      await updateDoc(doc(firebasestore, "tickets", selectedTicket.id), {
        status: "Résolu",
        updatedAt: Timestamp.now()
      });
      fetchTickets();
      setSelectedTicket(null);
    } catch (err) {
      console.error("Erreur lors de la fermeture du ticket:", err);
      setError("Échec de la fermeture du ticket");
    }
  };

  const filteredTickets = tickets.filter(ticket => {
    if (filter === "all") return true;
    return ticket.status?.toLowerCase() === filter.toLowerCase();
  });

  if (loading) {
    return (
      <SidebarLayout>
        <div className="flex justify-center items-center h-full">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
        </div>
      </SidebarLayout>
    );
  }

  if (error) {
    return (
      <SidebarLayout>
        <div className="flex justify-center items-center h-full">
          <div className="text-red-400 text-center p-6 bg-red-900/20 rounded-xl">
            <svg className="w-12 h-12 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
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
    );
  }

  return (
    <SidebarLayout>
      <div className="p-6">
        <div className="bg-gradient-to-br from-purple-900/40 to-lavender-900/30 p-6 rounded-xl shadow-2xl">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white">
                Tickets de support
              </h1>
              <p className="text-purple-300 mt-2">
                {filteredTickets.length} {filteredTickets.length > 1 ? 'tickets trouvés' : 'ticket trouvé'}
              </p>
            </div>
          
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            <button
              onClick={() => setFilter("all")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "all" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              Tous
            </button>
            <button
              onClick={() => setFilter("Non traité")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "Non traité" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              Non traités
            </button>
            <button
              onClick={() => setFilter("Ouvert")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "Ouvert" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              Ouverts
            </button>
            <button
              onClick={() => setFilter("En cours")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "En cours" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              En cours
            </button>
            <button
              onClick={() => setFilter("Résolu")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "Résolu" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              Résolus
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <div className="overflow-x-auto rounded-xl shadow-lg">
                <table className="min-w-full bg-[#1e0a33] text-white rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-gradient-to-r from-purple-900 to-[#4b0a7c]">
                      <th className="p-4 text-left font-semibold text-purple-100">Utilisateur</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Bordereau</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Type</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Date</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTickets.length > 0 ? (
                      filteredTickets.map((ticket, index) => (
                        <tr 
                          key={ticket.id}
                          onClick={() => handleOpenTicket(ticket)}
                          className={`cursor-pointer border-t border-purple-900/30 ${
                            index % 2 === 0 ? 'bg-[#1e0a33]' : 'bg-[#250d40]'
                          } hover:bg-[#3a1a5e] transition-all duration-200`}
                        >
                          <td className="p-4">
                            <div className="flex items-center">
                              <div className="bg-purple-600/20 w-10 h-10 rounded-full flex items-center justify-center mr-3">
                                <span className="text-purple-300 text-sm">
                                  {ticket.userName?.charAt(0).toUpperCase() || "A"}
                                </span>
                              </div>
                              <div className="font-medium">{ticket.user}</div>
                            </div>
                          </td>
                          <td className="p-4 truncate max-w-xs" title={ticket.bordereau}>
                            <span className="bg-purple-900/30 px-2 py-1 rounded text-sm">{ticket.bordereau}</span>
                          </td>
                          <td className="p-4 truncate max-w-xs" title={ticket.type}>
                            <div className="flex items-center">
                              <div className={`w-2 h-2 rounded-full mr-2 ${
                                ticket.type === 'Bug' ? 'bg-red-400' :
                                ticket.type === 'Question' ? 'bg-blue-400' :
                                'bg-yellow-400'
                              }`}></div>
                              {ticket.type}
                            </div>
                          </td>
                          <td className="p-4 text-purple-300 text-sm">
                            {formatDate(ticket.date)}
                          </td>
                          <td className="p-4">
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                              ticket.status === 'Résolu' ? 'bg-green-900/40 text-green-300' :
                              ticket.status === 'En cours' ? 'bg-blue-900/40 text-blue-300' :
                              ticket.status === 'Ouvert' ? 'bg-yellow-900/40 text-yellow-300' :
                              'bg-red-900/40 text-red-300'
                            }`}>
                              {ticket.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="p-8 text-center">
                          <div className="flex flex-col items-center justify-center text-purple-300">
                            <svg className="w-16 h-16 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <p className="text-xl">Aucun ticket trouvé</p>
                            <p className="mt-2">Essayez de modifier vos filtres</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Panneau de détail */}
            <div className="bg-[#1e0a33] rounded-xl shadow-lg p-6">
              {selectedTicket ? (
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <h2 className="text-xl font-bold text-purple-300">
                      Ticket #{selectedTicket.id.substring(0, 8)}
                    </h2>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      selectedTicket.status === 'Résolu' ? 'bg-green-900/40 text-green-300' :
                      selectedTicket.status === 'En cours' ? 'bg-blue-900/40 text-blue-300' :
                      selectedTicket.status === 'Ouvert' ? 'bg-yellow-900/40 text-yellow-300' :
                      'bg-red-900/40 text-red-300'
                    }`}>
                      {selectedTicket.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-white mb-1">Utilisateur</h3>
                    <p className="text-purple-200">{selectedTicket.userName}</p>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-white mb-1">Bordereau</h3>
                    <p className="text-purple-200">{selectedTicket.bordereau}</p>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-white mb-1">Type</h3>
                    <div className="flex items-center">
                      <div className={`w-2 h-2 rounded-full mr-2 ${
                        selectedTicket.type === 'Bug' ? 'bg-red-400' :
                        selectedTicket.type === 'Question' ? 'bg-blue-400' :
                        'bg-yellow-400'
                      }`}></div>
                      <p className="text-purple-200">{selectedTicket.type}</p>
                      <PriorityBadge priority={selectedTicket.priority} />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-white mb-1">Date</h3>
                    <p className="text-purple-200">{formatDate(selectedTicket.date)}</p>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-white mb-1">Description</h3>
                    <p className="text-purple-200 whitespace-pre-line">{selectedTicket.description}</p>
                  </div>
{selectedTicket?.imageUrl && (
  <div>
    <h3 className="text-lg font-semibold text-white mb-1">Preuve jointe</h3>
    <div className="mt-2">
      <img 
        src={selectedTicket.imageUrl} 
        alt="Preuve du ticket"
        className="max-w-full h-auto rounded-lg border border-purple-900/50 cursor-pointer hover:opacity-90 transition-opacity"
        onClick={() => window.open(selectedTicket.imageUrl, '_blank')}
      />
      <p className="text-purple-400 text-sm mt-1">
        Cliquez sur l'image pour l'agrandir
      </p>
    </div>
  </div>
)}
                  {selectedTicket.response && (
                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">Réponse</h3>
                      <p className="text-purple-200 whitespace-pre-line">{selectedTicket.response}</p>
                    </div>
                  )}

                  {(selectedTicket.status === "Non traité" || selectedTicket.status === "Ouvert") && (
                    <div className="space-y-4 pt-4">
                      <h3 className="text-lg font-semibold text-white">Répondre</h3>
                      <textarea
                        value={responseText}
                        onChange={(e) => setResponseText(e.target.value)}
                        className="w-full bg-[#2a0d4d] border border-purple-900/50 rounded-lg p-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                        rows={5}
                        placeholder="Écrivez votre réponse ici..."
                      />
                      <div className="flex gap-3">
                        <button
                          onClick={handleRespond}
                          disabled={isResponding || !responseText.trim()}
                          className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-all disabled:opacity-50"
                        >
                          {isResponding ? "Envoi..." : "Envoyer la réponse"}
                        </button>
                        {selectedTicket.status === "Ouvert" && (
                          <button
                            onClick={handleCloseTicket}
                            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-all"
                          >
                            Marquer comme résolu
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedTicket.status === "En cours" && (
                    <div className="pt-4">
                      <button
                        onClick={handleCloseTicket}
                        className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-all"
                      >
                        Marquer comme résolu
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center text-purple-300 py-12">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p>Sélectionnez un ticket pour voir les détails</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}