"use client";
import { collection, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";
import SidebarLayout from "../components/SidebarLayout";
import { firebasestore } from "../services/firebase";

interface Ticket {
  id: string;
  type: string;
  description: string;
  date: string;
  user: string;
  status: string;
  bordereau: string;
}

export default function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);

  useEffect(() => {
    const fetchTickets = async () => {
      const snapshot = await getDocs(collection(firebasestore, "tickets"));
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Ticket[];
      setTickets(data);
    };
    fetchTickets();
  }, []);

  return (
    <SidebarLayout>
      <h1 className="text-2xl font-bold mb-4">Tickets de support</h1>
      <div className="overflow-x-auto">
        <table className="min-w-full bg-[#1a1747] text-white border border-gray-700 table-fixed">
          <thead>
            <tr>
              <th className="w-1/6 p-2 border-r border-gray-600">Utilisateur</th>
              <th className="w-1/6 p-2 border-r border-gray-600">Bordereau</th>
              <th className="w-1/6 p-2 border-r border-gray-600">Type</th>
              <th className="w-2/6 p-2 border-r border-gray-600">Description</th>
              <th className="w-1/6 p-2 border-r border-gray-600">Date</th>
              <th className="w-1/6 p-2">Statut</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map(ticket => (
              <tr key={ticket.id} className="border-t border-gray-600 hover:bg-[#2a2765]">
                <td className="p-2 border-r border-gray-600 truncate" title={ticket.user}>
                  {ticket.user}
                </td>
                <td className="p-2 border-r border-gray-600 truncate" title={ticket.bordereau}>
                  {ticket.bordereau}
                </td>
                <td className="p-2 border-r border-gray-600 truncate" title={ticket.type}>
                  {ticket.type}
                </td>
                <td className="p-2 border-r border-gray-600 truncate" title={ticket.description}>
                  {ticket.description}
                </td>
                <td className="p-2 border-r border-gray-600 truncate" title={ticket.date}>
                  {ticket.date}
                </td>
                <td className="p-2 truncate" title={ticket.status}>
                  {ticket.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SidebarLayout>
  );
}