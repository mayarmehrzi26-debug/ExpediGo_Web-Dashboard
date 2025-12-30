"use client"
import { ArcElement, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from "chart.js"
import { collection, getDocs, query, Timestamp, where } from "firebase/firestore"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Bar, Doughnut } from "react-chartjs-2"
import SidebarLayout from "../components/SidebarLayout"
import { firebaseAuth, firebasestore } from "../services/firebase"

Chart.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement)

interface Delivery {
  status: string
  createdAt: Timestamp
}

interface PackagingOrder {
  status: "non traité" | "en cours" | "traité"
  timestamp: Timestamp
}

export default function DashboardPage() {
  const [userEmail, setUserEmail] = useState("")
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({
    todayOrders: 0,
    monthlyRevenue: 0,
    activeClients: 0,
    completionRate: 0,
  })
  const [salesData, setSalesData] = useState<number[]>([])
  const [statusData, setStatusData] = useState([0, 0, 0]) // [Livré, En cours, Annulé]
  const [recentActivities, setRecentActivities] = useState<any[]>([])
  const router = useRouter()

  useEffect(() => {
    const unsubscribe = firebaseAuth.onAuthStateChanged(async (user) => {
      if (user) {
        setUserEmail(user.email || "")
        await fetchDashboardData()
      } else {
        router.push("/login")
      }
    })
    return () => unsubscribe()
  }, [router])

  const fetchDashboardData = async () => {
    try {
      setLoading(true)

      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1)

      // 1. Commandes du jour
      const deliveriesQuery = query(
        collection(firebasestore, "livraisons"),
        where("createdAt", ">=", Timestamp.fromDate(today)),
      )
      const deliveriesSnapshot = await getDocs(deliveriesQuery)
      const todayDeliveries = deliveriesSnapshot.docs.map((doc) => doc.data() as Delivery)

      // 2. Commandes du mois
      const monthlyQuery = query(
        collection(firebasestore, "livraisons"),
        where("createdAt", ">=", Timestamp.fromDate(startOfMonth)),
      )
      const monthlySnapshot = await getDocs(monthlyQuery)
      const monthlyDeliveries = monthlySnapshot.docs.map((doc) => doc.data() as Delivery)

      // 3. Calcul du revenu (8 DT par commande)
      const deliveryFee = 8 // 8 DT par commande
      const todayRevenue = todayDeliveries.length * deliveryFee
      const monthlyRevenue = monthlyDeliveries.length * deliveryFee

      // 4. Statut des commandes
      const statusCounts = {
        delivered: monthlyDeliveries.filter((d) => d.status === "livré").length,
        inProgress: monthlyDeliveries.filter((d) => d.status === "en cours").length,
        cancelled: monthlyDeliveries.filter((d) => d.status === "annulé").length,
      }

      // 5. Données pour le graphique des ventes (7 derniers jours)
      const last7Days = Array(7).fill(0)
      const date = new Date()
      for (let i = 0; i < 7; i++) {
        const dayQuery = query(
          collection(firebasestore, "livraisons"),
          where(
            "createdAt",
            ">=",
            Timestamp.fromDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() - i, 0, 0, 0)),
          ),
          where(
            "createdAt",
            "<",
            Timestamp.fromDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() - i + 1, 0, 0, 0)),
          ),
        )
        const daySnapshot = await getDocs(dayQuery)
        last7Days[6 - i] = daySnapshot.size * deliveryFee
      }

      // Mise à jour du state
      setStats({
        todayOrders: todayDeliveries.length,
        monthlyRevenue,
        activeClients: monthlyDeliveries.length, // Simplification
        completionRate:
          monthlyDeliveries.length > 0 ? Math.round((statusCounts.delivered / monthlyDeliveries.length) * 100) : 0,
      })

      setSalesData(last7Days)
      setStatusData([statusCounts.delivered, statusCounts.inProgress, statusCounts.cancelled])

      // Activités récentes
      const recentDeliveries = monthlyDeliveries
        .sort((a, b) => b.createdAt.seconds - a.createdAt.seconds)
        .slice(0, 5)
        .map((delivery) => ({
          action: `Livraison ${delivery.status}`,
          client: `Client ${delivery.createdAt.seconds.toString().slice(-4)}`,
          time: formatTimeAgo(delivery.createdAt.toDate()),
          amount: `${deliveryFee} DT`,
          status: delivery.status,
        }))

      setRecentActivities(recentDeliveries)
    } catch (error) {
      console.error("Error fetching dashboard data:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatTimeAgo = (date: Date): string => {
    const now = new Date()
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

    if (diffInSeconds < 60) return "À l'instant"
    if (diffInSeconds < 3600) return `Il y a ${Math.floor(diffInSeconds / 60)} min`
    if (diffInSeconds < 86400) return `Il y a ${Math.floor(diffInSeconds / 3600)} h`
    return `Il y a ${Math.floor(diffInSeconds / 86400)} j`
  }

  // Données pour les graphiques
  const chartSalesData = {
    labels: ["J-6", "J-5", "J-4", "J-3", "J-2", "J-1", "Auj"],
    datasets: [
      {
        label: "Revenu (DT)",
        data: salesData,
        backgroundColor: "rgba(139, 92, 246, 0.7)",
        borderColor: "rgba(139, 92, 246, 1)",
        borderWidth: 1,
      },
    ],
  }

  const chartStatusData = {
    labels: ["Livrées avec succès", "En cours de traitement", "Non abouties"],
    datasets: [
      {
        data: statusData,
        backgroundColor: ["rgba(74, 222, 128, 0.7)", "rgba(250, 204, 21, 0.7)", "rgba(248, 113, 113, 0.7)"],
        borderColor: ["rgba(74, 222, 128, 1)", "rgba(250, 204, 21, 1)", "rgba(248, 113, 113, 1)"],
        borderWidth: 1,
      },
    ],
  }

  if (loading) {
    return (
      <SidebarLayout>
        <div className="flex justify-center items-center h-full">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
        </div>
      </SidebarLayout>
    )
  }

  return (
    <SidebarLayout>
      <div className="p-6">
        <div className="bg-gradient-to-br from-purple-900/40 to-lavender-900/30 p-6 rounded-xl shadow-2xl">
          <h1 className="text-3xl font-bold text-white mb-2">Tableau de bord</h1>

          {/* Cartes de statistiques */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatCard
              title="Commandes aujourd'hui"
              value={stats.todayOrders.toString()}
              change={`+${Math.floor(Math.random() * 10)}%`}
              trend="up"
            />
            <StatCard
              title="Revenu mensuel"
              value={`${stats.monthlyRevenue} DT`}
              change={`+${Math.floor(Math.random() * 5)}.${Math.floor(Math.random() * 9)}%`}
              trend="up"
            />
            <StatCard
              title="Clients actifs"
              value={stats.activeClients.toString()}
              change={`+${Math.floor(Math.random() * 3)}%`}
              trend="up"
            />
            <StatCard
              title="Taux de complétion"
              value={`${stats.completionRate}%`}
              change={`${stats.completionRate > 50 ? "+" : ""}${Math.floor(Math.random() * 5)}%`}
              trend={stats.completionRate > 50 ? "up" : "down"}
            />
          </div>

          {/* Graphiques */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="bg-[#1e0a33] p-6 rounded-xl shadow-lg border border-purple-900/30 lg:col-span-2">
              <h3 className="text-white font-medium mb-4">Revenu des 7 derniers jours (DT)</h3>
              <div className="h-64">
                <Bar
                  data={chartSalesData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        labels: {
                          color: "#E9D5FF",
                        },
                      },
                    },
                    scales: {
                      y: {
                        beginAtZero: true,
                        ticks: {
                          color: "#E9D5FF",
                        },
                        grid: {
                          color: "rgba(200, 182, 255, 0.1)",
                        },
                      },
                      x: {
                        ticks: {
                          color: "#E9D5FF",
                        },
                        grid: {
                          color: "rgba(200, 182, 255, 0.1)",
                        },
                      },
                    },
                  }}
                />
              </div>
            </div>

            <div className="bg-[#1e0a33] p-6 rounded-xl shadow-lg border border-purple-900/30">
              <h3 className="text-white font-medium mb-4">Répartition des livraisons</h3>

              {/* Statistiques en cercle avec indicateurs */}
              <div className="relative">
                <div className="h-64 relative">
                  <Doughnut
                    data={chartStatusData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          display: false, // On va créer notre propre légende
                        },
                        tooltip: {
                          enabled: true,
                          bodyColor: "#E9D5FF",
                          titleColor: "#E9D5FF",
                          backgroundColor: "#1e0a33",
                          callbacks: {
                            label: (context) => {
                              const total = context.dataset.data.reduce((a, b) => a + b, 0)
                              const percentage = ((context.parsed / total) * 100).toFixed(1)
                              return `${context.label}: ${context.parsed} (${percentage}%)`
                            },
                          },
                        },
                      },
                      cutout: "60%",
                    }}
                  />

                  {/* Centre du cercle avec total */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-white">{statusData.reduce((a, b) => a + b, 0)}</div>
                      <div className="text-sm text-purple-300">Total</div>
                    </div>
                  </div>
                </div>

                {/* Légende personnalisée avec indicateurs */}
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="w-3 h-3 rounded-full bg-green-400 mr-3"></div>
                      <span className="text-white text-sm">Livrées</span>
                    </div>
                    <div className="flex items-center">
                      <span className="text-white font-medium mr-2">{statusData[0]}</span>
                      <span className="text-green-400 text-sm">
                        {statusData.reduce((a, b) => a + b, 0) > 0
                          ? `${((statusData[0] / statusData.reduce((a, b) => a + b, 0)) * 100).toFixed(1)}%`
                          : "0%"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="w-3 h-3 rounded-full bg-yellow-400 mr-3"></div>
                      <span className="text-white text-sm">En traitement</span>
                    </div>
                    <div className="flex items-center">
                      <span className="text-white font-medium mr-2">{statusData[1]}</span>
                      <span className="text-yellow-400 text-sm">
                        {statusData.reduce((a, b) => a + b, 0) > 0
                          ? `${((statusData[1] / statusData.reduce((a, b) => a + b, 0)) * 100).toFixed(1)}%`
                          : "0%"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="w-3 h-3 rounded-full bg-red-400 mr-3"></div>
                      <span className="text-white text-sm">Interrompues</span>
                    </div>
                    <div className="flex items-center">
                      <span className="text-white font-medium mr-2">{statusData[2]}</span>
                      <span className="text-red-400 text-sm">
                        {statusData.reduce((a, b) => a + b, 0) > 0
                          ? `${((statusData[2] / statusData.reduce((a, b) => a + b, 0)) * 100).toFixed(1)}%`
                          : "0%"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Barre de progression globale */}
                <div className="mt-4 pt-4 border-t border-purple-900/30">
                  <div className="flex justify-between text-sm text-purple-300 mb-2">
                    <span>Performance globale</span>
                    <span>{stats.completionRate}%</span>
                  </div>
                  <div className="w-full bg-purple-900/30 rounded-full h-2">
                    <div
                      className="bg-gradient-to-r from-green-400 to-green-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${stats.completionRate}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dernières activités */}
          <div className="bg-[#1e0a33] p-6 rounded-xl shadow-lg border border-purple-900/30">
            <h3 className="text-white font-medium mb-4">Activités récentes</h3>
            <div className="space-y-4">
              {recentActivities.map((activity, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 hover:bg-[#2d1150] rounded-lg transition-colors"
                >
                  <div>
                    <p className="text-white">
                      {activity.action} - {activity.client}
                    </p>
                    <p className="text-purple-300 text-sm">{activity.time}</p>
                  </div>
                  <p className={`font-medium ${activity.status === "annulé" ? "text-red-400" : "text-green-400"}`}>
                    {activity.amount}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SidebarLayout>
  )
}

function StatCard({
  title,
  value,
  change,
  trend,
}: {
  title: string
  value: string
  change: string
  trend: "up" | "down"
}) {
  return (
    <div className="bg-[#1e0a33] p-6 rounded-xl shadow-lg border border-purple-900/30">
      <h3 className="text-purple-300 text-sm font-medium">{title}</h3>
      <div className="flex items-end mt-2">
        <p className="text-2xl font-bold text-white">{value}</p>
        <span className={`ml-2 text-sm flex items-center ${trend === "up" ? "text-green-400" : "text-red-400"}`}>
          {change}
          {trend === "up" ? (
            <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
            </svg>
          ) : (
            <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          )}
        </span>
      </div>
    </div>
  )
}
