"use client";
import { collection, doc, getDoc, getDocs, orderBy, query, Timestamp, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import SidebarLayout from "../components/SidebarLayout";
import { firebasestore } from "../services/firebase";

interface User {
  id: string;
  name: string;
}

interface Client {
  id: string;
  name: string;
  address: string;
}

interface Address {
  id: string;
  address: string;
}

interface Delivery {
  id: string;
  originAddress: string;
  destinationAddress: string;
  client: string;
  isExchange: boolean;
  isFragile: boolean;
  termsAccepted: boolean;
  quantity: number;
  totalAmount: number;
  createdAt: Timestamp | Date;
  status: string | null;
  qrCodeUrl: string;
  createdBy: string;
  assignedTo: string;
  products: {
    name: string;
    price: number;
    quantity: number;
  }[];
  exchangeDetails?: {
    productName: string;
    description: string;
    status: string;
  } | null;
}

interface PackagingOrder {
  id: string;
  size: string;
  quantity: number;
  price: number;
  totalPrice: number;
  status: "non traité" | "en cours" | "traité";
  timestamp: Timestamp | Date;
  createdBy: string;
  destinationAddress: string;
  assignedTo: string;
}

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState<"deliveries" | "packaging">("deliveries");
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [packagingOrders, setPackagingOrders] = useState<PackagingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Delivery | PackagingOrder | null>(null);

  const fetchUser = async (userId: string): Promise<User | null> => {
    try {
      const userDoc = await getDoc(doc(firebasestore, "users", userId));
      return userDoc.exists() ? { id: userDoc.id, ...userDoc.data() } as User : null;
    } catch (error) {
      console.error("Error fetching user:", error);
      return null;
    }
  };

  const fetchClient = async (clientId: string): Promise<Client | null> => {
    try {
      const clientDoc = await getDoc(doc(firebasestore, "clients", clientId));
      if (clientDoc.exists()) {
        const clientData = clientDoc.data();
        return {
          id: clientDoc.id,
          name: clientData.name || "Client inconnu",
          address: clientData.address || "Adresse inconnue"
        };
      }
      return null;
    } catch (error) {
      console.error("Error fetching client:", error);
      return null;
    }
  };

  const fetchAddress = async (addressId: string): Promise<Address | null> => {
    try {
      const addressDoc = await getDoc(doc(firebasestore, "adresses", addressId));
      return addressDoc.exists() ? { id: addressDoc.id, address: addressDoc.data().address } as Address : null;
    } catch (error) {
      console.error("Error fetching address:", error);
      return null;
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Fetch deliveries
        const deliveriesSnapshot = await getDocs(collection(firebasestore, "livraisons"));
        const deliveriesData = await Promise.all(
          deliveriesSnapshot.docs.map(async (doc) => {
            const data = doc.data();
            
            const client = await fetchClient(data.client);
            const createdBy = await fetchUser(data.createdBy);
            const assignedTo = data.assignedTo ? await fetchUser(data.assignedTo) : null;
            const originAddress = await fetchAddress(data.address);
            
            // Vérifier s'il y a des échanges pour cette commande
            let exchangeDetails = null;
            if (data.status === "Echange") {
              const exchangeQuery = query(
                collection(firebasestore, "exchanges"),
                where("commandeId", "==", doc.id),
                orderBy("createdAt", "desc")
              );
              const exchangeSnapshot = await getDocs(exchangeQuery);
              if (!exchangeSnapshot.empty) {
                const exchangeData = exchangeSnapshot.docs[0].data();
                exchangeDetails = {
                  productName: exchangeData.productName || "Produit inconnu",
                  description: exchangeData.description || "Aucune description",
                  status: exchangeData.status || "En attente"
                };
              }
            }
            
            return {
              id: doc.id,
              ...data,
              client: client?.name || "Client inconnu",
              destinationAddress: client?.address || "Adresse inconnue",
              originAddress: originAddress?.address || "Adresse inconnue",
              createdBy: createdBy?.name || "Expéditeur inconnu",
              assignedTo: assignedTo?.name || "Non assigné",
              createdAt: data.createdAt?.toDate() || new Date(),
              products: data.products || [],
              exchangeDetails: exchangeDetails
            } as Delivery;
          })
        );
        setDeliveries(deliveriesData);

        // Fetch packaging orders
        const ordersSnapshot = await getDocs(collection(firebasestore, "orders"));
        const ordersData = await Promise.all(
          ordersSnapshot.docs.map(async (doc) => {
            const data = doc.data();
            
            const createdBy = await fetchUser(data.createdBy);
            const destinationAddress = await fetchAddress(data.addressId);
            const assignedTo = data.assignedTo ? await fetchUser(data.assignedTo) : null;
            
            return {
              id: doc.id,
              ...data,
              createdBy: createdBy?.name || "Expéditeur inconnu",
              destinationAddress: destinationAddress?.address || "Adresse inconnue",
              assignedTo: assignedTo?.name || "Non assigné",
              timestamp: data.timestamp?.toDate() || new Date(),
            } as PackagingOrder;
          })
        );
        setPackagingOrders(ordersData);

      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const formatDate = (date: Date | Timestamp | undefined): string => {
    if (!date) return "Date inconnue";
    const jsDate = date instanceof Date ? date : date.toDate();
    return jsDate.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleOrderClick = (order: Delivery | PackagingOrder) => {
    setSelectedOrder(order);
  };

  const closeModal = () => {
    setSelectedOrder(null);
  };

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
        {/* Modal pour afficher les détails */}
        {selectedOrder && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1e0a33] rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-2xl font-bold text-white">Détails de la commande</h2>
                <button 
                  onClick={closeModal}
                  className="text-purple-300 hover:text-white"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-purple-300 mb-2">Informations de base</h3>
                  {'client' in selectedOrder && (
                    <p className="text-white"><span className="text-purple-300">Client:</span> {selectedOrder.client}</p>
                  )}
                  <p className="text-white"><span className="text-purple-300">Expéditeur:</span> {selectedOrder.createdBy}</p>
                  <p className="text-white"><span className="text-purple-300">Livreur:</span> {selectedOrder.assignedTo}</p>
                  <p className="text-white"><span className="text-purple-300">Date:</span> {formatDate('createdAt' in selectedOrder ? selectedOrder.createdAt : selectedOrder.timestamp)}</p>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-purple-300 mb-2">Adresse</h3>
                  {'originAddress' in selectedOrder ? (
                    <>
                      <p className="text-white"><span className="text-purple-300">Origine:</span> {selectedOrder.originAddress}</p>
                      <p className="text-white"><span className="text-purple-300">Destination:</span> {selectedOrder.destinationAddress}</p>
                    </>
                  ) : (
                    <p className="text-white"><span className="text-purple-300">Destination:</span> {selectedOrder.destinationAddress}</p>
                  )}
                </div>
              </div>

              {'products' in selectedOrder && selectedOrder.products.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-purple-300 mb-2">Produits</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full bg-[#250d40] rounded-lg">
                      <thead>
                        <tr className="border-b border-purple-900">
                          <th className="p-3 text-left text-purple-300">Produit</th>
                          <th className="p-3 text-left text-purple-300">Prix unitaire</th>
                          <th className="p-3 text-left text-purple-300">Quantité</th>
                          <th className="p-3 text-left text-purple-300">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedOrder.products.map((product, index) => (
                          <tr key={index} className="border-b border-purple-900/30">
                            <td className="p-3 text-white">{product.name}</td>
                            <td className="p-3 text-white">{product.price.toFixed(2)} dt</td>
                            <td className="p-3 text-white">{product.quantity}</td>
                            <td className="p-3 text-white">{(product.price * product.quantity).toFixed(2)} dt</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {'exchangeDetails' in selectedOrder && selectedOrder.exchangeDetails && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold text-purple-300 mb-2">Détails d'échange</h3>
                  <div className="bg-[#250d40] rounded-lg p-4">
                    <div className="grid grid-cols-3 gap-4 mb-2">
                      <div>
                        <p className="text-purple-300 text-sm">Produit</p>
                        <p className="text-white">{selectedOrder.exchangeDetails.productName}</p>
                      </div>
                      <div>
                        <p className="text-purple-300 text-sm">Statut</p>
                        <p className="text-white">{selectedOrder.exchangeDetails.status}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-purple-300 text-sm">Raison</p>
                      <p className="text-white">{selectedOrder.exchangeDetails.description}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-[#250d40] p-4 rounded-lg">
                <p className="text-xl font-bold text-white text-right">
                  Total: {'totalAmount' in selectedOrder ? 
                    selectedOrder.totalAmount.toFixed(2) : 
                    selectedOrder.totalPrice.toFixed(2)} dt
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="bg-gradient-to-br from-purple-900/40 to-lavender-900/30 p-6 rounded-xl shadow-2xl">
          <h1 className="text-3xl font-bold text-white mb-8">Gestion des Commandes</h1>

          {/* Tabs */}
          <div className="flex border-b border-purple-800 mb-6">
            <button
              onClick={() => setActiveTab("deliveries")}
              className={`px-6 py-3 font-medium text-lg ${
                activeTab === "deliveries"
                  ? "text-white border-b-2 border-purple-400"
                  : "text-purple-300 hover:text-white"
              }`}
            >
              Livraisons ({deliveries.length})
            </button>
            <button
              onClick={() => setActiveTab("packaging")}
              className={`px-6 py-3 font-medium text-lg ${
                activeTab === "packaging"
                  ? "text-white border-b-2 border-purple-400"
                  : "text-purple-300 hover:text-white"
              }`}
            >
              Emballages ({packagingOrders.length})
            </button>
          </div>

          {/* Deliveries Tab */}
          {activeTab === "deliveries" && (
            <div className="overflow-x-auto rounded-xl shadow-lg">
              <table className="min-w-full bg-[#1e0a33] text-white rounded-xl overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-purple-900 to-[#4b0a7c]">
                    <th className="p-4 text-left">Client</th>
                    <th className="p-4 text-left">Expéditeur</th>
                    <th className="p-4 text-left">Livreur</th>
                    <th className="p-4 text-left">Adresse Origine</th>
                    <th className="p-4 text-left">Adresse Destination</th>
                    <th className="p-4 text-left">Date</th>
                    <th className="p-4 text-left">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.length > 0 ? (
                    deliveries.map((delivery, index) => (
                      <tr 
                        key={delivery.id}
                        onClick={() => handleOrderClick(delivery)}
                        className={`border-t border-purple-900/30 ${
                          index % 2 === 0 ? 'bg-[#1e0a33]' : 'bg-[#250d40]'
                        } hover:bg-[#3a1a5e] transition-all duration-200 cursor-pointer`}
                      >
                        <td className="p-4">{delivery.client}</td>
                        <td className="p-4">{delivery.createdBy}</td>
                        <td className="p-4">{delivery.assignedTo}</td>
                        <td className="p-4">{delivery.originAddress}</td>
                        <td className="p-4">{delivery.destinationAddress}</td>
                        <td className="p-4">{formatDate(delivery.createdAt)}</td>
                        <td className="p-4">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                            !delivery.status ? 'bg-gray-900/40 text-gray-300' :
                            delivery.status.toLowerCase() === 'livré' ? 'bg-green-900/40 text-green-300' :
                            delivery.status === 'Echange' ? 'bg-orange-900/40 text-orange-300' :
                            'bg-yellow-900/40 text-yellow-300'
                          }`}>
                            {delivery.status || 'En attente'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="p-8 text-center">
                        <div className="flex flex-col items-center justify-center text-purple-300">
                          <svg className="w-16 h-16 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <p className="text-xl">Aucune livraison trouvée</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Packaging Tab */}
          {activeTab === "packaging" && (
            <div className="overflow-x-auto rounded-xl shadow-lg">
              <table className="min-w-full bg-[#1e0a33] text-white rounded-xl overflow-hidden">
                <thead>
                  <tr className="bg-gradient-to-r from-purple-900 to-[#4b0a7c]">
                    <th className="p-4 text-left">Client</th>
                    <th className="p-4 text-left">Livreur</th>
                    <th className="p-4 text-left">Taille</th>
                    <th className="p-4 text-left">Adresse Destination</th>
                    <th className="p-4 text-left">Date</th>
                    <th className="p-4 text-left">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {packagingOrders.length > 0 ? (
                    packagingOrders.map((order, index) => (
                      <tr 
                        key={order.id}
                        onClick={() => handleOrderClick(order)}
                        className={`border-t border-purple-900/30 ${
                          index % 2 === 0 ? 'bg-[#1e0a33]' : 'bg-[#250d40]'
                        } hover:bg-[#3a1a5e] transition-all duration-200 cursor-pointer`}
                      >
                        <td className="p-4">{order.createdBy}</td>
                        <td className="p-4">{order.assignedTo}</td>
                        <td className="p-4">{order.size}</td>
                        <td className="p-4">{order.destinationAddress}</td>
                        <td className="p-4">{formatDate(order.timestamp)}</td>
                        <td className="p-4">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                            order.status === 'traité' ? 'bg-green-900/40 text-green-300' :
                            order.status === 'en cours' ? 'bg-yellow-900/40 text-yellow-300' :
                            'bg-red-900/40 text-red-300'
                          }`}>
                            {order.status}
                          </span>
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
                          <p className="text-xl">Aucune commande d'emballage trouvée</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </SidebarLayout>
  );
}