"use client";
import { collection, doc, getDoc, getDocs, increment, query, serverTimestamp, Timestamp, where, writeBatch } from "firebase/firestore";
import { useEffect, useState } from "react";
import SidebarLayout from "../components/SidebarLayout";
import { firebasestore } from "../services/firebase";
import { sendFCMNotification } from '../services/fcm';

interface WithdrawalRequest {
  id: string;
  userId: string; 
  userName: string; 
  RIB: string; 
  amount: number;
  createdAt: Timestamp | string;
  paymentMethod: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  processedAt?: Timestamp | string;
}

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

const StatusBadge = ({ status }: { status: string }) => {
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
      status === 'approved' ? 'bg-green-900/40 text-green-300' :
      status === 'rejected' ? 'bg-red-900/40 text-red-300' :
      'bg-yellow-900/40 text-yellow-300'
    }`}>
      {status === 'pending' ? 'En attente' : 
       status === 'approved' ? 'Approuvé' : 'Rejeté'}
    </span>
  );
};
const sendNotification = async (userId: string, title: string, body: string): Promise<boolean> => {
  try {
    // Vérifier que la clé FCM est bien configurée
    if (!process.env.NEXT_PUBLIC_FCM_SERVER_KEY) {
      console.error("Clé serveur FCM non configurée");
      throw new Error("Configuration des notifications manquante");
    }

    // Récupérer le token FCM de l'utilisateur
    const userDoc = await getDoc(doc(firebasestore, "users", userId));
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      console.warn("Aucun token FCM trouvé pour cet utilisateur");
      throw new Error("L'utilisateur n'a pas de token de notification");
    }

    // Envoyer la notification via l'API FCM
    const response = await fetch('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `key=${process.env.NEXT_PUBLIC_FCM_SERVER_KEY}`
      },
      body: JSON.stringify({
        to: fcmToken,
        notification: {
          title: title,
          body: body,
          icon: "/logo.png"
        },
        data: {
          click_action: "FLUTTER_NOTIFICATION_CLICK",
          type: "withdrawal_update"
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error("Échec de l'envoi de la notification:", errorData);
      throw new Error(`Erreur FCM: ${errorData.error || response.statusText}`);
    }

    return true;
  } catch (error) {
    console.error("Erreur lors de l'envoi de la notification:", error);
    throw error; // On propage l'erreur pour la gérer dans les fonctions appelantes
  }
};
export default function WithdrawalRequestsPage() {
  const [requests, setRequests] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [selectedRequest, setSelectedRequest] = useState<WithdrawalRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Récupérer toutes les demandes de retrait
      const snapshot = await getDocs(collection(firebasestore, "withdrawalRequests"));
      
      // Créer un tableau de promesses pour récupérer les noms d'utilisateurs
      const requestsWithUserNames = await Promise.all(
        snapshot.docs.map(async (doc) => {
          const requestData = doc.data();
          let userName = "Utilisateur inconnu";
          let RIB = "RIB inconnu";

          try {
            // Rechercher l'utilisateur dans la collection 'users'
            const usersQuery = query(
              collection(firebasestore, "users"),
              where("uid", "==", requestData.userId)
            );
            const userSnapshot = await getDocs(usersQuery);
            
            if (!userSnapshot.empty) {
              userName = userSnapshot.docs[0].data().name || "Utilisateur sans nom";
              RIB = userSnapshot.docs[0].data().rib || "RIB non fourni";
            } else {
              // Si pas trouvé dans users, chercher dans clients
              const clientDoc = await getDoc(doc(firebasestore, "clients", requestData.userId));
              if (clientDoc.exists()) {
                userName = clientDoc.data().name || clientDoc.data().fullName || "Client sans nom";
                RIB = clientDoc.data().rib || "RIB non fourni";
              }
            }
          } catch (error) {
            console.error("Erreur lors de la récupération du nom:", error);
          }
          
          return {
            id: doc.id,
            userId: requestData.userId,
            userName: userName,
            RIB: RIB,
            amount: requestData.amount || 0,
            createdAt: requestData.createdAt || "Date inconnue",
            paymentMethod: requestData.paymentMethod || "Méthode inconnue",
            status: requestData.status || "pending",
            rejectionReason: requestData.rejectionReason || "",
            processedAt: requestData.processedAt || null
          } as WithdrawalRequest;
        })
      );
      
      setRequests(requestsWithUserNames);
    } catch (err) {
      console.error("Erreur de chargement:", err);
      setError("Échec du chargement des demandes");
    } finally {
      setLoading(false);
    }
  };


const handleApprove = async (requestId: string, userId: string, amount: number) => {
  try {
    setIsProcessing(true);
    setError(null);
    
    const batch = writeBatch(firebasestore);
    const requestRef = doc(firebasestore, "withdrawalRequests", requestId);
    
    batch.update(requestRef, {
      status: "approved",
      processedAt: serverTimestamp()
    });

    const soldeRef = doc(firebasestore, "soldes", userId);
    batch.update(soldeRef, {
      soldeDisponible: increment(amount),
      soldeEnAttente: increment(-amount),
      lastUpdated: serverTimestamp()
    });

    // Commit du batch d'abord
    await batch.commit();
    console.log(`[Withdrawal] Demande ${requestId} approuvée avec succès`);

    // Ensuite envoyer la notification
    try {
      console.log(`[Notification] Envoi de notification pour approbation à l'utilisateur ${userId}`);
      const notificationResult = await sendFCMNotification(
        userId, 
        "Demande approuvée", 
        `Votre demande de retrait de ${amount.toFixed(2)} dt a été approuvée.`,
        { requestId, status: 'approved', amount: amount.toString() }
      );

      if (!notificationResult.success) {
        console.warn(`[Notification] Échec de l'envoi: ${notificationResult.error}`);
        setError("La demande a été approuvée mais la notification n'a pas pu être envoyée");
      } else {
        console.log('[Notification] Notification envoyée avec succès');
      }
    } catch (notificationError) {
      console.error('[Notification] Erreur lors de l\'envoi:', notificationError);
      setError("La demande a été approuvée mais la notification n'a pas pu être envoyée");
    }

    fetchRequests();
    setSelectedRequest(null);
  } catch (err) {
    console.error('[Withdrawal] Erreur lors de l\'approbation:', err);
    setError(`Échec de l'approbation: ${err instanceof Error ? err.message : 'Erreur inconnue'}`);
  } finally {
    setIsProcessing(false);
  }
};

const handleReject = async () => {
  if (!selectedRequest || !rejectionReason.trim()) return;

  try {
    setIsProcessing(true);
    setError(null);
    
    const batch = writeBatch(firebasestore);
    const requestRef = doc(firebasestore, "withdrawalRequests", selectedRequest.id);
    
    batch.update(requestRef, {
      status: "rejected",
      rejectionReason: rejectionReason,
      processedAt: serverTimestamp()
    });

    // Commit du batch d'abord
    await batch.commit();
    console.log(`[Withdrawal] Demande ${selectedRequest.id} rejetée avec succès`);

    // Ensuite envoyer la notification
    try {
      console.log(`[Notification] Envoi de notification pour rejet à l'utilisateur ${selectedRequest.userId}`);
      const notificationResult = await sendFCMNotification(
        selectedRequest.userId, 
        "Demande rejetée", 
        `Votre demande de retrait a été rejetée. Raison: ${rejectionReason}`,
        { 
          requestId: selectedRequest.id, 
          status: 'rejected',
          rejectionReason: rejectionReason
        }
      );

      if (!notificationResult.success) {
        console.warn(`[Notification] Échec de l'envoi: ${notificationResult.error}`);
        setError("La demande a été rejetée mais la notification n'a pas pu être envoyée");
      } else {
        console.log('[Notification] Notification envoyée avec succès');
      }
    } catch (notificationError) {
      console.error('[Notification] Erreur lors de l\'envoi:', notificationError);
      setError("La demande a été rejetée mais la notification n'a pas pu être envoyée");
    }

    fetchRequests();
    setSelectedRequest(null);
    setRejectionReason("");
  } catch (err) {
    console.error('[Withdrawal] Erreur lors du rejet:', err);
    setError(`Échec du rejet: ${err instanceof Error ? err.message : 'Erreur inconnue'}`);
  } finally {
    setIsProcessing(false);
  }
};

  const filteredRequests = requests.filter(request => {
    if (filter === "all") return true;
    return request.status === filter;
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
                Demandes de paiement
              </h1>
              <p className="text-purple-300 mt-2">
                {filteredRequests.length} {filteredRequests.length > 1 ? 'demandes trouvées' : 'demande trouvée'}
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
              Toutes
            </button>
            <button
              onClick={() => setFilter("pending")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "pending" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              En attente
            </button>
            <button
              onClick={() => setFilter("approved")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "approved" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              Approuvées
            </button>
            <button
              onClick={() => setFilter("rejected")}
              className={`px-4 py-2 rounded-lg transition-all ${
                filter === "rejected" 
                  ? "bg-gradient-to-r from-purple-600 to-pink-600 shadow-md" 
                  : "bg-[#2a0d4d] hover:bg-[#3a1a5e]"
              }`}
            >
              Rejetées
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <div className="overflow-x-auto rounded-xl shadow-lg">
                <table className="min-w-full bg-[#1e0a33] text-white rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-gradient-to-r from-purple-900 to-[#4b0a7c]">
                      <th className="p-4 text-left font-semibold text-purple-100">Utilisateur</th>
                      <th className="p-4 text-left font-semibold text-purple-100">RIB</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Montant</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Méthode</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Date</th>
                      <th className="p-4 text-left font-semibold text-purple-100">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRequests.length > 0 ? (
                      filteredRequests.map((request, index) => (
                        <tr 
                          key={request.id}
                          onClick={() => setSelectedRequest(request)}
                          className={`cursor-pointer border-t border-purple-900/30 ${
                            index % 2 === 0 ? 'bg-[#1e0a33]' : 'bg-[#250d40]'
                          } hover:bg-[#3a1a5e] transition-all duration-200 ${
                            selectedRequest?.id === request.id ? 'ring-2 ring-purple-500' : ''
                          }`}
                        >
                          <td className="p-4">
                            <div className="flex items-center">
                              <div className="bg-purple-600/20 w-10 h-10 rounded-full flex items-center justify-center mr-3">
                                <span className="text-purple-300 text-sm">
                                  {request.userName?.charAt(0).toUpperCase() || "U"}
                                </span>
                              </div>
                              <div className="font-medium">{request.userName}</div>
                            </div>
                          </td>
                          <td className="p-4">
                            {request.RIB}
                          </td>
                          <td className="p-4">
                            {request.amount.toFixed(2)} dt
                          </td>
                          <td className="p-4">
                            {request.paymentMethod}
                          </td>
                          <td className="p-4 text-purple-300 text-sm">
                            {formatDate(request.createdAt)}
                          </td>
                          <td className="p-4">
                            <StatusBadge status={request.status} />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="p-8 text-center">
                          <div className="flex flex-col items-center justify-center text-purple-300">
                            <svg className="w-16 h-16 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <p className="text-xl">Aucune demande trouvée</p>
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
              {selectedRequest ? (
                <div className="space-y-4">
                  <div className="flex justify-between items-start">
                    <h2 className="text-xl font-bold text-purple-300">
                      Demande #{selectedRequest.id.substring(0, 8)}
                    </h2>
                    <StatusBadge status={selectedRequest.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">Utilisateur</h3>
                      <p className="text-purple-200">{selectedRequest.userName}</p>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">RIB</h3>
                      <p className="text-purple-200">{selectedRequest.RIB}</p>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">Montant</h3>
                      <p className="text-purple-200">{selectedRequest.amount.toFixed(2)} dt</p>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">Méthode de paiement</h3>
                      <p className="text-purple-200">{selectedRequest.paymentMethod}</p>
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">Date de demande</h3>
                      <p className="text-purple-200">{formatDate(selectedRequest.createdAt)}</p>
                    </div>
                  </div>

                  {selectedRequest.status === "rejected" && selectedRequest.rejectionReason && (
                    <div className="mt-4 p-4 bg-[#2a0d4d]/50 rounded-lg border border-red-900/50">
                      <h3 className="text-lg font-semibold text-red-300 mb-2">Raison du rejet</h3>
                      <p className="text-red-200 whitespace-pre-line">
                        {selectedRequest.rejectionReason}
                      </p>
                    </div>
                  )}

                  {selectedRequest.processedAt && (
                    <div>
                      <h3 className="text-lg font-semibold text-white mb-1">
                        {selectedRequest.status === "approved" ? "Date d'approbation" : "Date de rejet"}
                      </h3>
                      <p className="text-purple-200">{formatDate(selectedRequest.processedAt)}</p>
                    </div>
                  )}

                  {selectedRequest.status === "pending" && (
                    <div className="space-y-4 pt-4">
                      <div className="flex gap-3">
                        <button
                          onClick={() => handleApprove(selectedRequest.id, selectedRequest.userId, selectedRequest.amount)}
                          disabled={isProcessing}
                          className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-4 py-2 rounded-lg transition-all disabled:opacity-50 shadow-md hover:shadow-lg"
                        >
                          {isProcessing ? "Traitement..." : "Approuver"}
                        </button>
                        <button
                          onClick={() => setRejectionReason("")}
                          className="flex-1 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white px-4 py-2 rounded-lg transition-all shadow-md hover:shadow-lg"
                        >
                          Rejeter
                        </button>
                      </div>

                      {/* Zone de raison de rejet intégrée */}
                      {rejectionReason !== null && (
                        <div className="mt-4 p-4 bg-[#2a0d4d] rounded-lg border border-purple-900/50 shadow-lg">
                          <h3 className="text-lg font-semibold text-white mb-3">Raison du rejet</h3>
                          <textarea
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            className="w-full bg-[#1e0a33] border border-purple-900/50 rounded-lg p-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                            rows={3}
                            placeholder="Veuillez indiquer la raison du rejet..."
                          />
                          <div className="flex justify-end gap-3 mt-4">
                            <button
                              onClick={() => setRejectionReason(null)}
                              className="px-4 py-2 bg-[#2a0d4d] hover:bg-[#3a1a5e] text-white rounded-lg transition-all"
                            >
                              Annuler
                            </button>
                            <button
                              onClick={handleReject}
                              disabled={!rejectionReason.trim() || isProcessing}
                              className="px-4 py-2 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white rounded-lg transition-all disabled:opacity-50 shadow-md hover:shadow-lg"
                            >
                              {isProcessing ? "Envoi..." : "Confirmer le rejet"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center text-purple-300 py-12">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p>Sélectionnez une demande pour voir les détails</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}