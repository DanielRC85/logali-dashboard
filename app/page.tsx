// 'use client': useState y useEffect no existen en Server Components
// Recharts usa APIs del browser — requiere ejecución en el cliente
'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Pago } from '@/types/pago'
import { calcularMetricas, calcularAlertas, normalizarTexto, formatearMoneda } from '@/lib/metrics'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LabelList } from 'recharts'

type Filtro = 'todos' | 'completed' | 'refunded'
const COLORES = ['#1d4ed8', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd']

export default function Dashboard() {
  const [pagos, setPagos] = useState<Pago[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [cursoFiltro, setCursoFiltro] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function cargarPagos() {
      const { data, error } = await supabase.from('pagos').select('*')
      if (error) setError(error.message)
      else setPagos((data ?? []) as Pago[])
      setCargando(false)
    }
    cargarPagos()
  }, [])

  const metricas = calcularMetricas(pagos)
  const alertas  = calcularAlertas(pagos)

  // Tres filtros encadenados en memoria — con 6 filas no justifica queries adicionales a Supabase
  // cursoFiltro (clic en gráfico) + filtro (tabs de estado) + busqueda (input de texto)
  const pagosFiltrados = pagos
    .filter(p => filtro === 'todos' || p.estado === filtro)
    .filter(p => !cursoFiltro || p.curso === cursoFiltro)
    .filter(p =>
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

  function exportarCSV() {
    const escapar = (v: unknown) => {
      const s = String(v ?? '')
      return s.includes(',') ? `"${s}"` : s
    }
    const headers = ['ID Pago','Nombre','Email','Curso','Importe','Moneda','Estado','Fecha']
    const filas = pagosFiltrados.map(p => [
      p.id_pago, p.nombre, p.email, p.curso,
      p.importe, p.moneda, p.estado,
      new Date(p.fecha).toLocaleDateString('es-CO'),
    ])
    const csv = [headers, ...filas].map(r => r.map(escapar).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    a.download = 'formapro-pagos.csv'
    a.click()
    // setTimeout 150ms: a.click() inicia la descarga de forma asíncrona
    // Revocar la URL de inmediato causa race condition y el archivo no se descarga
    setTimeout(() => URL.revokeObjectURL(url), 150)
  }

  if (cargando) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center space-y-3">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-slate-500 text-sm">Cargando pagos...</p>
      </div>
    </div>
  )

  if (error) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-700">Error: {error}</div>
    </div>
  )

  const tabs: { label: string; value: Filtro; count: number }[] = [
    { label: 'Todos',       value: 'todos',     count: pagos.length },
    { label: 'Completados', value: 'completed', count: pagos.filter(p => p.estado === 'completed').length },
    { label: 'Reembolsos',  value: 'refunded',  count: pagos.filter(p => p.estado === 'refunded').length },
  ]

  return (
    <div className="min-h-screen bg-slate-50">

      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://logaligroup.com/wp-content/uploads/2026/06/03_Logos-Formacion-logo-y-texto-derecha-1400x700.png"
              alt="Logali Group"
              className="h-8 object-contain"
              onError={e => { e.currentTarget.style.display = 'none' }}
            />
            <div className="h-6 w-px bg-slate-200" />
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">Sistema de Pagos</p>
              <h1 className="text-sm font-semibold text-slate-700">FormaPro Academy</h1>
            </div>
          </div>
          <button
            onClick={exportarCSV}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            ↓ Exportar CSV
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-6">

        {alertas.length > 0 && (
          <div className="space-y-2">
            {alertas.map((alerta, i) => (
              <div key={i} className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-5 py-3 text-amber-800 text-sm font-medium shadow-sm">
                ⚠️ {alerta}
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard titulo="Ingresos Totales" valor={formatearMoneda(metricas.ingresos, 'COP')}    icono="💰" color="blue"    />
          <KpiCard titulo="Nº de Pagos"      valor={String(metricas.numeroPagos)}                 icono="🧾" color="indigo"  />
          <KpiCard titulo="Reembolsos"       valor={String(metricas.numeroReembolsos)}             icono="↩️" color="red"     />
          <KpiCard titulo="Ticket Medio"     valor={formatearMoneda(metricas.ticketMedio, 'COP')} icono="📊" color="emerald" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-semibold text-slate-700">Ingresos por curso</h2>
            {cursoFiltro && (
              <button
                onClick={() => setCursoFiltro(null)}
                className="text-xs text-blue-600 hover:underline"
              >
                ✕ Limpiar filtro: {cursoFiltro}
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400 mb-5">
            {cursoFiltro ? `Mostrando: ${cursoFiltro}` : 'Haz clic en una barra para filtrar la tabla'}
          </p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={datosCurso} margin={{ top: 20, right: 16, left: 0, bottom: 4 }}>
              <XAxis dataKey="curso" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v: number) => `$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(v) => [formatearMoneda(Number(v), 'COP'), 'Ingresos']}
                contentStyle={{ border: 'none', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: '13px' }}
              />
              <Bar
                dataKey="total"
                radius={[6,6,0,0]}
                cursor="pointer"
                onClick={(data: unknown) => {
                  const item = data as { curso: string }
                  // Fix 2: al seleccionar curso, resetea el filtro de estado
                  // para evitar tabla vacía cuando el tab activo no tiene pagos de ese curso
                  setFiltro('todos')
                  setCursoFiltro(cursoFiltro === item.curso ? null : item.curso)
                }}
              >
                <LabelList
                  dataKey="total"
                  position="top"
                  formatter={(v: unknown) => `$${(Number(v)/1000).toFixed(0)}k`}
                  style={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                />
                {datosCurso.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={COLORES[i % COLORES.length]}
                    opacity={cursoFiltro && cursoFiltro !== entry.curso ? 0.3 : 1}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex bg-white border border-slate-200 rounded-xl p-1 shadow-sm gap-1">
            {tabs.map(tab => (
              <button
                key={tab.value}
                onClick={() => {
                  // Fix 1: al cambiar tab de estado, limpia el filtro de curso
                  // para evitar tabla vacía cuando el curso seleccionado no tiene ese estado
                  setFiltro(tab.value)
                  setCursoFiltro(null)
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  filtro === tab.value
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
                <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${
                  filtro === tab.value ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-500'
                }`}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Buscar por nombre o curso (ignora tildes y mayúsculas)..."
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="flex-1 bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-700 placeholder:text-slate-500 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-700">Registro de pagos</h2>
            <p className="text-xs text-slate-400 mt-0.5">{pagosFiltrados.length} de {pagos.length} pagos</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {['ID Pago','Nombre','Email','Curso','Importe','Estado','Fecha'].map(col => (
                    <th key={col} className="px-5 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {pagosFiltrados.map(p => (
                  <tr key={p.id_pago} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-4 font-mono text-xs text-slate-400">{p.id_pago}</td>
                    <td className="px-5 py-4 font-medium text-slate-800">{p.nombre}</td>
                    <td className="px-5 py-4 text-slate-500">{p.email || <span className="text-slate-300">—</span>}</td>
                    <td className="px-5 py-4 text-slate-600">{p.curso}</td>
                    <td className="px-5 py-4 font-semibold text-slate-800">{formatearMoneda(Number(p.importe), p.moneda)}</td>
                    <td className="px-5 py-4"><EstadoBadge estado={p.estado} /></td>
                    <td className="px-5 py-4 text-slate-400 text-xs">{new Date(p.fecha).toLocaleDateString('es-CO')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pagosFiltrados.length === 0 && (
              <div className="text-center py-12 text-slate-400">
                <p className="text-2xl mb-2">🔍</p>
                <p className="text-sm">Sin resultados para &ldquo;{busqueda || cursoFiltro}&rdquo;</p>
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 pb-4">
          FormaPro Dashboard · Next.js · Supabase · Vercel
        </p>
      </main>
    </div>
  )
}

const colorMap: Record<string, string> = {
  blue:    'bg-blue-50 text-blue-600 border-blue-100',
  indigo:  'bg-indigo-50 text-indigo-600 border-indigo-100',
  red:     'bg-red-50 text-red-600 border-red-100',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
}

function KpiCard({ titulo, valor, icono, color }: { titulo: string; valor: string; icono: string; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{titulo}</p>
        <span className={`text-sm px-2 py-1 rounded-lg border ${colorMap[color]}`}>{icono}</span>
      </div>
      <p className="text-2xl font-bold text-slate-900">{valor}</p>
    </div>
  )
}

function EstadoBadge({ estado }: { estado: string }) {
  const estilos: Record<string, string> = {
    completed: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    refunded:  'bg-red-50 text-red-600 border border-red-200',
  }
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${estilos[estado] ?? 'bg-slate-100 text-slate-600'}`}>
      {estado}
    </span>
  )
}