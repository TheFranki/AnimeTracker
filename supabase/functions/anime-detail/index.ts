import { createClient } from 'npm:@supabase/supabase-js@2';

const ANILIST = 'https://graphql.anilist.co';
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CHARS = 4500;
const CHUNK_BYTES = 450;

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
  'id,title,image_url,is_adult,year,format,status,genres,score,episodes,duration,season,studios,synopsis,synopsis_es,detail_at';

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

const bytes = (s: string) => new TextEncoder().encode(s).length;
function chunks(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  const push = (piece: string) => {
    if (cur && bytes(`${cur} ${piece}`) > CHUNK_BYTES) {
      out.push(cur);
      cur = piece;
    } else {
      cur = cur ? `${cur} ${piece}` : piece;
    }
  };
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (!sentence) continue;
    if (bytes(sentence) <= CHUNK_BYTES) push(sentence);
    else for (const word of sentence.split(/\s+/)) push(word);
  }
  if (cur) out.push(cur);
  return out;
}

async function mm(q: string): Promise<string | null> {
  const url = new URL('https://api.mymemory.translated.net/get');
  url.searchParams.set('q', q);
  url.searchParams.set('langpair', 'en|es');
  const email = Deno.env.get('MYMEMORY_EMAIL');
  if (email) url.searchParams.set('de', email);

  const res = await fetch(url);
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  const text = body?.responseData?.translatedText;
  if (Number(body?.responseStatus) !== 200 || typeof text !== 'string' || !text) return null;
  if (/MYMEMORY WARNING/i.test(text)) return null;
  return clean(text);
}

async function translate(text: string): Promise<string | null> {
  let src = text;
  if (src.length > MAX_CHARS) {
    const cut = src.lastIndexOf('. ', MAX_CHARS);
    src = src.slice(0, cut > 0 ? cut + 1 : MAX_CHARS);
  }

  const paragraphs: string[] = [];
  for (const para of src.split(/\n{2,}/)) {
    const pieces: string[] = [];
    for (const piece of chunks(para.trim())) {
      const t = await mm(piece);
      if (t === null) return null;
      pieces.push(t);
    }
    if (pieces.length) paragraphs.push(pieces.join(' '));
  }
  return paragraphs.join('\n\n') || null;
}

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

    if (body.translate === true) {
      if (!row?.synopsis) return json({ synopsis_es: null });
      if (row.synopsis_es) return json({ synopsis_es: row.synopsis_es });
      const es = await translate(row.synopsis);
      if (es) await sb.from('anime').update({ synopsis_es: es }).eq('id', id);
      return json({ synopsis_es: es });
    }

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
          title: row?.title || media.title?.romaji || media.title?.english || 'Sin título',
          image_url: media.coverImage?.large ?? row?.image_url ?? '',
          is_adult: !!media.isAdult || (media.genres ?? []).includes('Hentai'),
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
          result = { ...record, synopsis_es: row?.synopsis_es ?? null };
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