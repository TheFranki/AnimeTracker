import { createClient } from 'npm:@supabase/supabase-js@2';

const ANILIST = 'https://graphql.anilist.co';
const TTL_MS = 6 * 60 * 60 * 1000;
const PER_PAGE = 24;

const FORMATS = new Set(['TV', 'MOVIE', 'OVA', 'ONA', 'SPECIAL']);
const STATUSES = new Set(['RELEASING', 'FINISHED', 'NOT_YET_RELEASED']);

const SORTS = new Set([
  'POPULARITY_DESC', 'SCORE_DESC', 'TITLE_ROMAJI', 'TITLE_ROMAJI_DESC',
  'START_DATE_DESC', 'START_DATE',
]);

const GENRES = new Set([
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo',
  'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life',
  'Sports', 'Supernatural', 'Thriller',
]);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const QUERY = `
query ($page: Int, $perPage: Int, $search: String, $sort: [MediaSort], $isAdult: Boolean,
       $format: MediaFormat, $genre: String, $genreNot: [String], $status: MediaStatus,
       $statusNot: MediaStatus, $after: FuzzyDateInt, $before: FuzzyDateInt) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage }
    media(type: ANIME, isAdult: $isAdult, search: $search, sort: $sort, format: $format,
          genre: $genre, genre_not_in: $genreNot, status: $status, status_not: $statusNot,
          startDate_greater: $after, startDate_lesser: $before) {
      id
      isAdult
      format
      status
      genres
      averageScore
      popularity
      startDate { year }
      title { romaji english }
      coverImage { large }
    }
  }
}`;

const COLS = 'id,title,image_url,is_adult,year,format,status,genres,score,popularity';

type Row = {
  id: number; title: string; image_url: string; is_adult: boolean; year: number | null;
  format: string | null; status: string | null; genres: string[];
  score: number | null; popularity: number | null;
};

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

const pick = (v: unknown, allowed: Set<string>): string => (allowed.has(String(v)) ? String(v) : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const body = await req.json().catch(() => ({}));
    const search = String(body.search ?? '').trim().slice(0, 60);
    const page = Math.min(Math.max(parseInt(body.page, 10) || 1, 1), 40);
    const format = pick(body.format, FORMATS);
    const genre = pick(body.genre, GENRES);
    const status = pick(body.status, STATUSES);
    const sort = pick(body.sort, SORTS);
    const y = Number(body.year);
    const year = Number.isInteger(y) && y >= 1950 && y <= new Date().getFullYear() + 2 ? y : 0;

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

    const key = [adult ? 'a' : 's', search.toLowerCase(), format, genre, year, status, sort, page].join('|');

    const fromIds = async (ids: number[], hasNext: boolean) => {
      const { data } = await sb.from('anime').select(COLS).in('id', ids);
      const byId = new Map((data as Row[] | null ?? []).map((r) => [r.id, r]));
      const items = ids.map((id) => byId.get(id)).filter((r): r is Row => !!r);
      return { items, hasNext };
    };

    const { data: cached } = await sb
      .from('anime_cache')
      .select('anime_ids,has_next,fetched_at')
      .eq('key', key)
      .maybeSingle();

    if (cached && Date.now() - new Date(cached.fetched_at).getTime() < TTL_MS) {
      return json(await fromIds(cached.anime_ids, cached.has_next));
    }

    const variables: Record<string, unknown> = {
      page,
      perPage: PER_PAGE,
      sort: [sort || (search ? 'SEARCH_MATCH' : 'POPULARITY_DESC')],
    };
    if (search) variables.search = search;
    if (!adult) variables.isAdult = false;
    if (format) variables.format = format;
    if (genre) variables.genre = genre;
    if (status) variables.status = status;
    if (year) {
      variables.after = (year - 1) * 10000 + 9999;
      variables.before = (year + 1) * 10000;
    }
    const byDate = sort === 'START_DATE_DESC' || sort === 'START_DATE';
    if (byDate) {
      if (sort === 'START_DATE_DESC' && !status) variables.statusNot = 'NOT_YET_RELEASED';
      if (!year) variables.after = 10000;
    }
    if (!adult) variables.genreNot = ['Hentai'];
    variables.formatNot = ['MUSIC'];

    const res = await fetch(ANILIST, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: QUERY, variables }),
    });

    const pageData = res.ok ? (await res.json())?.data?.Page : null;

    if (!pageData) {
      if (cached) return json(await fromIds(cached.anime_ids, cached.has_next));
      return json({ error: 'upstream' }, 502);
    }

    const items: Row[] = pageData.media
      .map((m: any) => ({
        id: m.id,
        title: m.title?.romaji || m.title?.english || 'Sin título',
        image_url: m.coverImage?.large,
        is_adult: !!m.isAdult || (m.genres ?? []).includes('Hentai'),
        year: m.startDate?.year ?? null,
        format: m.format ?? null,
        status: m.status ?? null,
        genres: m.genres ?? [],
        score: m.averageScore ?? null,
        popularity: m.popularity ?? null,
      }))
      .filter((r: Row) => r.image_url && r.format !== 'MUSIC' && (adult || !r.is_adult));

    const hasNext = !!pageData.pageInfo?.hasNextPage;

    if (items.length) {
      await sb.from('anime').upsert(items, { onConflict: 'id' });
    }
    await sb.from('anime_cache').upsert({
      key,
      anime_ids: items.map((i) => i.id),
      has_next: hasNext,
      fetched_at: new Date().toISOString(),
    });

    return json({ items, hasNext });
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});