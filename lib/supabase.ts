import { createClient } from '@supabase/supabase-js'

// Publishable key: diseñada para exponerse en el cliente — no es la secret key
// La seguridad real la provee RLS en PostgreSQL, no ocultar esta llave
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

// Singleton: una sola instancia compartida por toda la app
// Evita crear múltiples conexiones redundantes por cada render de componente
export const supabase = createClient(supabaseUrl, supabaseKey)