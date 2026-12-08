import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession } from '@/lib/authSession';
import { getSupabaseService } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const CACHE_HEADERS = { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requireSession(request: NextRequest) {
  const session = getRequestSession(request);
  if (!session) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Please sign in to save menus.' },
        { status: 401, headers: CACHE_HEADERS },
      ),
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Menu favorites are unavailable.' },
        { status: 503, headers: CACHE_HEADERS },
      ),
    };
  }

  return { email: session.email.trim().toLowerCase(), supabase: getSupabaseService() };
}

async function loadMenu(supabase: ReturnType<typeof getSupabaseService>, id: string) {
  const { data, error } = await supabase
    .from('cached_menus')
    .select('id, restaurant_name, restaurant_category, address, lat, lng, menu_data, thumbnail, target_language, original_currency, target_currency, exchange_rate, detected_language, item_count, created_at, user_id')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function loadFavoriteCount(supabase: ReturnType<typeof getSupabaseService>, id: string) {
  const { data, error } = await supabase
    .from('cached_menu_favorite_counts')
    .select('favorite_count')
    .eq('menu_id', id)
    .maybeSingle();

  if (error) throw error;
  return Number(data?.favorite_count) || 0;
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireSession(request);
  if ('error' in auth) return auth.error;

  const id = params.id;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ success: false, error: 'Invalid menu id.' }, { status: 400, headers: CACHE_HEADERS });
  }

  try {
    const menu = await loadMenu(auth.supabase, id);
    if (!menu) {
      return NextResponse.json({ success: false, error: 'Menu not found.' }, { status: 404, headers: CACHE_HEADERS });
    }

    if (typeof menu.user_id === 'string' && menu.user_id.trim().toLowerCase() === auth.email) {
      return NextResponse.json({ success: false, error: 'You cannot favorite your own menu.' }, { status: 403, headers: CACHE_HEADERS });
    }

    const { data: existing, error: existingError } = await auth.supabase
      .from('map_menu_favorites')
      .select('menu_id')
      .eq('menu_id', id)
      .eq('user_email', auth.email)
      .maybeSingle();
    if (existingError) throw existingError;

    if (!existing) {
      const { error: insertError } = await auth.supabase
        .from('map_menu_favorites')
        .insert({ menu_id: id, user_email: auth.email });
      // A concurrent request can win the unique-key race. It still represents
      // one favorite and the database trigger increments the count only once.
      if (insertError && insertError.code !== '23505') throw insertError;
    }

    const favoriteCount = await loadFavoriteCount(auth.supabase, id);
    const { user_id, ...publicMenu } = menu;
    return NextResponse.json(
      { success: true, isFavorited: true, favoriteCount, menu: publicMenu },
      { headers: CACHE_HEADERS },
    );
  } catch (error) {
    console.error('[menu-cache favorite] save failed:', error);
    return NextResponse.json({ success: false, error: 'Menu could not be saved.' }, { status: 503, headers: CACHE_HEADERS });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireSession(request);
  if ('error' in auth) return auth.error;

  const id = params.id;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ success: false, error: 'Invalid menu id.' }, { status: 400, headers: CACHE_HEADERS });
  }

  try {
    const { error } = await auth.supabase
      .from('map_menu_favorites')
      .delete()
      .eq('menu_id', id)
      .eq('user_email', auth.email);
    if (error) throw error;

    const favoriteCount = await loadFavoriteCount(auth.supabase, id);
    return NextResponse.json(
      { success: true, isFavorited: false, favoriteCount },
      { headers: CACHE_HEADERS },
    );
  } catch (error) {
    console.error('[menu-cache favorite] remove failed:', error);
    return NextResponse.json({ success: false, error: 'Menu favorite could not be removed.' }, { status: 503, headers: CACHE_HEADERS });
  }
}
