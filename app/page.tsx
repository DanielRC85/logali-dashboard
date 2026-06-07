'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Pago } from '@/types/pago'
import {
  calcularMetricas,
  calcularAlertas,
  normalizarTexto,
  formatearMoneda,
} from '@/lib/metrics'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts'

export default function Dashboard() {
  const [pagos, setPagos] = useState<Pago[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function cargarPagos() {
      const { data, error } = await supabase.from('pagos').select('*')
      if (error) {
        setError(error.message)
      } else {
        setPagos((data ?? []) as Pago[])
      }
      setCargando(false)
    }
    cargarPagos()
  }, [])

  const metricas = calcularMetricas(pagos)
  const alertas = calcularAlertas(pagos)

  const pagosFiltrados = pagos.filter(p =>
    normalizarTexto(p.nombre).includes(normalizarTexto(busqueda)) ||
    normalizarTexto(p.curso).includes(normalizarTexto(busqueda))
  )

  const datosCurso = Object.entries(
    pagos
      .filter(p => p.estado === 'completed')
      .reduce((acc, p) => {
        acc[p.curso] = (acc[p.curso] ?? 0) + Number(p.importe)
        return acc
      }, {} as Record<string, number>)
  ).map(([curso, total]) => ({ curso, total }))

  if (cargando) return <div className="p-8 text-center text-gray-500">Cargando pagos...</div>
  if (error)    return <div className="p-8 text-center text-red-600">Error: {error}</div>

  return (
    <main className="p-6 max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">FormaPro — Dashboard de Pagos</h1>

      {alertas.length > 0 && (
        <div className="space-y-2">
          {alertas.map((alerta, i) => (
            <div key={i} className="flex items-center gap-2 bg-yellow-50 border border-yellow-300 rounded-lg px-4 py-3 text-yellow-800 text-sm">
              ⚠️ {alerta}
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard titulo="Ingresos Totales"  valor={formatearMoneda(metricas.ingresos, 'COP')} />
        <KpiCard titulo="Nº de Pagos"       valor={String(metricas.numeroPagos)} />
        <KpiCard titulo="Reembolsos"        valor={String(metricas.numeroReembolsos)} />
        <KpiCard titulo="Ticket Medio"      valor={formatearMoneda(metricas.ticketMedio, 'COP')} />
      </div>

      <div className="bg-white rounded-lg border p-4">
        <h2 className="font-semibold text-gray-700 mb-4">Ingresos por curso (completados)</h2>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={datosCurso} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
            <XAxis dataKey="curso" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v) => formatearMoneda(Number(v), 'COP')} />
            <Bar dataKey="total" fill="#4f46e5" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <input
        type="text"
        placeholder="Buscar por nombre o curso (ignora tildes y mayúsculas)..."
        value={busqueda}
        onChange={e => setBusqueda(e.target.value)}
        className="w-full border rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
      />

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
            <tr>
              {['ID Pago','Nombre','Email','Curso','Importe','Estado','Fecha'].map(col => (
                <th key={col} className="px-4 py-3 text-left font-medium">{col}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {pagosFiltrados.map(p => (
              <tr key={p.id_pago} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-mono text-xs text-gray-500">{p.id_pago}</td>
                <td className="px-4 py-3 font-medium">{p.nombre}</td>
                <td className="px-4 py-3 text-gray-500">{p.email || '—'}</td>
                <td className="px-4 py-3">{p.curso}</td>
                <td className="px-4 py-3 font-medium">{formatearMoneda(Number(p.importe), p.moneda)}</td>
                <td className="px-4 py-3"><EstadoBadge estado={p.estado} /></td>
                <td className="px-4 py-3 text-gray-500">
                  {new Date(p.fecha).toLocaleDateString('es-CO')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pagosFiltrados.length === 0 && (
          <p className="text-center py-8 text-gray-400 text-sm">
            Sin resultados para &ldquo;{busqueda}&rdquo;
          </p>
        )}
      </div>
    </main>
  )
}

function KpiCard({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="bg-white rounded-lg border p-4 space-y-1">
      <p className="text-xs text-gray-500 uppercase tracking-wide">{titulo}</p>
      <p className="text-xl font-bold text-gray-900">{valor}</p>
    </div>
  )
}

function EstadoBadge({ estado }: { estado: string }) {
  const estilos: Record<string, string> = {
    completed: 'bg-green-100 text-green-700',
    refunded:  'bg-red-100 text-red-700',
  }
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${estilos[estado] ?? 'bg-gray-100 text-gray-600'}`}>
      {estado}
    </span>
  )
}