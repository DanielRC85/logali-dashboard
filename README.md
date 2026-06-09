# FormaPro Dashboard

Dashboard de pagos para FormaPro Academy. Lee la tabla `pagos` de Supabase
y muestra cuatro KPIs (ingresos totales, nº de pagos, reembolsos y ticket
medio), una tabla completa de pagos y un gráfico de ingresos por curso.
La moneda se formatea con `Intl.NumberFormat` leyendo el campo `moneda`
de cada fila — sin valores hardcodeados.

**Producción:** https://logali-dashboard-gamma.vercel.app  
**Repositorio:** https://github.com/DanielRC85/logali-dashboard  
**Stack:** Next.js 16 · React 19 · Supabase · Recharts · Tailwind v4 · Vercel

---

## Arquitectura

```
types/pago.ts    — contrato de datos
lib/supabase.ts  — cliente singleton
lib/metrics.ts   — lógica de negocio (cálculos, alertas, normalización)
app/page.tsx     — presentación y estado
```

Separación de responsabilidades deliberada: la lógica de negocio en `metrics.ts`
es independiente de la UI y de la capa de datos. Cada función es pura —
recibe datos, devuelve resultados, sin efectos secundarios.

---

## Decisiones técnicas

**Seguridad: publishable key + RLS**  
La service_role key no existe en el código ni en el repositorio — solo la
publishable key, cargada desde variables de entorno. El control de acceso
lo ejerce RLS en PostgreSQL: con la policy correcta, la key pública solo
expone lo que las políticas permiten explícitamente. RLS no es un extra
de seguridad, es el mecanismo de control real en esta arquitectura.

**Cálculos en memoria**  
Con 6 registros, múltiples queries SQL introducen complejidad sin ganancia.
Cargo todo en una query y calculo en JavaScript. Si el dataset escalara,
movería las agregaciones a SQL con funciones server-side.

**Métricas con criterio**  
El ticket medio se calcula sobre completados únicamente — un reembolso no
es una venta efectiva e incluirlo en el denominador distorsiona el indicador.
Los ingresos totales excluyen reembolsos por la misma razón.

---

## Extras

**Búsqueda con normalización Unicode**  
Buscar "diaz" encuentra "Díaz", "lopez" encuentra "López". Usa NFD para
descomponer caracteres acentuados y eliminar las marcas diacríticas. Mismo
algoritmo que uso en producción en Synapse Pearl Tech para keywords de
WhatsApp Business — donde clientes colombianos necesitan disparar flujos
con o sin tildes.

**Alerta de negocio**  
Detecta pagos `completed` sin email registrado. En este dataset: Carlos Pérez
(PAY-004) completó su pago pero nunca recibió el correo de bienvenida que
el flujo n8n de la Prueba 1 envía. El dashboard convierte ese dato pasivo
en un indicador accionable.

**Exportar CSV**  
Descarga los pagos según los filtros activos. Implementado con
Blob + `URL.createObjectURL` — Web API nativa, sin librerías externas.

**Filtros de estado + gráfico interactivo**  
Tabs Todos/Completados/Reembolsos apilables con la búsqueda de texto.
El gráfico de barras es clickeable: seleccionar un curso filtra la tabla
y atenúa visualmente las barras no seleccionadas.

---

## Uso de IA

**Qué le pedí:** estructura del cliente Supabase singleton, integración de
Recharts, layout del dashboard con Tailwind, base de las funciones de métricas.

**Qué le corregí:**

`Number(p.importe)` en el reduce — Supabase serializa columnas `NUMERIC`
como string en JavaScript. Sin la conversión, `0 + "120000"` concatena en
vez de sumar. La IA no lo había contemplado.

`setTimeout(() => URL.revokeObjectURL(url), 150)` — el código original
revocaba la URL inmediatamente después de `a.click()`. Como la descarga
se inicia de forma asíncrona, revocar antes de que el browser lea la URL
cancela el archivo silenciosamente. El timeout lo resuelve.

Cast explícito en el `onClick` del gráfico — Recharts tipea el callback
de `<Bar>` como `BarRectangleItem`, que no incluye los campos del dato.
TypeScript rechazaba `data.curso`. Corregí tipando el parámetro como
`unknown` y casteando a `{ curso: string }`.

---

## Correr localmente

```bash
npm install
# Crear .env.local con las credenciales (ver .env.example)
npm run dev
```