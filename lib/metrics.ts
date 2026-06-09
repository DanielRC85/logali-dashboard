import { Pago } from '@/types/pago'

export function calcularMetricas(pagos: Pago[]) {
  const completados = pagos.filter(p => p.estado === 'completed')

  // Supabase serializa columnas NUMERIC como string en JavaScript
  // Sin Number(), suma + "120000" concatena en vez de sumar
  const ingresos = completados.reduce((suma, p) => suma + Number(p.importe), 0)

  return {
    ingresos,
    numeroPagos: pagos.length,
    numeroReembolsos: pagos.filter(p => p.estado === 'refunded').length,
    // Ticket medio sobre completados, no sobre el total
    // Un reembolso no es una venta efectiva — incluirlo distorsiona el indicador
    ticketMedio: completados.length > 0 ? ingresos / completados.length : 0,
  }
}

export function calcularAlertas(pagos: Pago[]): string[] {
  const alertas: string[] = []
  const sinEmail = pagos.filter(p => p.estado === 'completed' && !p.email).length
  if (sinEmail > 0) {
    alertas.push(`${sinEmail} pago${sinEmail > 1 ? 's' : ''} completado${sinEmail > 1 ? 's' : ''} sin correo electrónico`)
  }
  const reembolsos = pagos.filter(p => p.estado === 'refunded').length
  if (reembolsos > 0) {
    alertas.push(`${reembolsos} pago${reembolsos > 1 ? 's' : ''} reembolsado${reembolsos > 1 ? 's' : ''}`)
  }
  return alertas
}

export function normalizarTexto(texto: string): string {
  // NFD descompone caracteres acentuados en letra base + marca diacrítica
  // La regex elimina esas marcas: "Díaz" → "Diaz", "López" → "Lopez"
  // Mismo patrón usado en producción en Synapse para keywords de WhatsApp
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function formatearMoneda(importe: number, moneda: string): string {
  // Intl.NumberFormat lee el código ISO de moneda dinámicamente
  // No está hardcodeado — si llega USD, EUR o COP lo formatea correctamente
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: moneda.toUpperCase(),
  }).format(importe)
}