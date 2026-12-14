import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ROUTES } from '@/constants/routes'
import { env } from '@/lib/env'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { pathname } = request.nextUrl

  const isAuthRoute = pathname === ROUTES.LOGIN || pathname === ROUTES.REGISTER
  const isProtectedRoute =
    pathname.startsWith('/cliente') || pathname.startsWith('/admin')

  // Si no es ni una ruta protegida ni una ruta de auth, retornamos directamente sin hacer llamada a auth de red
  if (!isAuthRoute && !isProtectedRoute) {
    return supabaseResponse
  }

  // Refresh session — solo para rutas que realmente lo necesitan
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Unauthenticated user trying to access protected route
  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone()
    url.pathname = ROUTES.LOGIN
    url.search = ''
    // Escaneó el QR de la tablet con la cámara del celular sin tener la sesión
    // abierta: después de entrar, vuelve directo a la entrada (loginAction
    // solo acepta este destino y el de invitaciones).
    if (pathname === '/cliente/entrar') {
      url.searchParams.set('next', `${pathname}${request.nextUrl.search}`)
    }
    return NextResponse.redirect(url)
  }

  // Authenticated user trying to visit login/register
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone()
    // We'll redirect to client dashboard by default; role check happens in the layout
    url.pathname = ROUTES.CLIENTE_DASHBOARD
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next/static|_next/image|favicon.ico|icons|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
