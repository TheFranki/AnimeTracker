import { createClient } from 'npm:@supabase/supabase-js@2';

const ANILIST = 'https://graphql.anilist.co';
const TTL_MS = 6 * 60 * 60 * 1000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id isAdult format status genres averageScore popularity episodes duration season
    description(asHtml: false)
    startDate { year }
    title { romaji english }
    coverImage { large }
    studios(isMain: true) { nodes { name } }
  }
}`;

const COLS =
  'id,title,image_url,is_adult,year,format,status,genres,score,episodes,duration,season,studios,synopsis,detail_at';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });


const isAdultAge = (birth?: string | null): boolean => {
  if (!birth) return false;
  const limit = new Date();
  limit.setUTCFullYear(limit.getUTCFullYear() - 18);
  return new Date(`${birth}T00:00:00Z`) <= limit;
};

const blocked = (r: any) => !!r && (r.is_adult || (r.genres ?? []).includes('Hentai'));


const clean = (s?: string | null) =>
  (s ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const body = await req.json().catch(() => ({}));
    const id = Number(body.id);
    if (!Number.isInteger(id) || id < 1) return json({ error: 'bad_request' }, 400);

    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    let adult = false;
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (token) {
      const { data } = await sb.auth.getUser(token);
      if (data.user) {
        const { data: p } = await sb
          .from('profiles')
          .select('birth_date,show_adult')
          .eq('id', data.user.id)
          .maybeSingle();
        adult = !!p?.show_adult && isAdultAge(p.birth_date);
      }
    }

    const { data: row } = await sb.from('anime').select(COLS).eq('id', id).maybeSingle();
    if (blocked(row) && !adult) return json({ error: 'not_found' }, 404);

    let result: any = row;
    const fresh = !!row?.detail_at && Date.now() - new Date(row.detail_at).getTime() < TTL_MS;

    if (!fresh) {
      const res = await fetch(ANILIST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: QUERY, variables: { id } }),
      });
      if (!res.ok) console.error('AniList respondió', res.status);
      const media = res.ok ? (await res.json())?.data?.Media : null;

      if (media) {
        const record = {
          id: media.id,
          title: media.title?.romaji || media.title?.english || 'Sin título',
          image_url: media.coverImage?.large ?? row?.image_url ?? '',
          is_adult: !!media.isAdult,
          year: media.startDate?.year ?? null,
          format: media.format ?? null,
          status: media.status ?? null,
          genres: media.genres ?? [],
          score: media.averageScore ?? null,
          popularity: media.popularity ?? null,
          episodes: media.episodes ?? null,
          duration: media.duration ?? null,
          season: media.season ?? null,
          studios: media.studios?.nodes?.map((s: any) => s.name) ?? [],
          synopsis: clean(media.description) || null,
          detail_at: new Date().toISOString(),
        };

        const { data, error } = await sb
          .from('anime')
          .upsert(record, { onConflict: 'id' })
          .select(COLS)
          .single();

        if (error) {
          console.error('anime upsert:', error);
          result = record;
        } else {
          result = data;
        }
      }
    }

    if (!result || (blocked(result) && !adult)) return json({ error: 'not_found' }, 404);

    const { is_adult: _a, detail_at: _d, ...pub } = result;
    return json(pub);
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});