import { createClient } from 'npm:@supabase/supabase-js@2';

const ANILIST = 'https://graphql.anilist.co';
const TTL_MS = 6 * 60 * 60 * 1000;
const PER_PAGE = 24;
const RAW_PER_PAGE = 50;      // si AniList entrega menos por página, igual funciona: solo da más vueltas
const MAX_RAW_PAGES = 6;      // tandas de AniList que se recorren para armar la lista del inicio
const HOME_LIST_MAX = 96;     // tope de animes en la lista del inicio
const NEW_DAYS = 400;         // un anime que empezó hace menos de esto es "nuevo": no necesita enlace de streaming

const FORMATS = new Set(['TV', 'MOVIE', 'OVA', 'ONA', 'SPECIAL']);
const STATUSES = new Set(['RELEASING', 'FINISHED', 'NOT_YET_RELEASED']);
const SORTS = new Set([
  'POPULARITY_DESC', 'SCORE_DESC', 'TITLE_ROMAJI', 'TITLE_ROMAJI_DESC',
  'START_DATE_DESC', 'START_DATE', 'END_DATE_DESC',
]);
const GENRES = new Set([
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo',
  'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life',
  'Sports', 'Supernatural', 'Thriller',
]);
const ORIGINS = new Set(['JP', 'CN', 'KR', 'TW']);

/** plataformas internacionales: basta con que AniList tenga un enlace de streaming a alguna */
const STREAM_RE = /crunchyroll|netflix|prime video|amazon|hidive|disney|hulu|tubi|funimation|\bmax\b|apple tv|vrv/i;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const QUERY = `
query ($page: Int, $perPage: Int, $search: String, $sort: [MediaSort], $isAdult: Boolean,
       $format: MediaFormat, $formatIn: [MediaFormat], $formatNot: [MediaFormat],
       $genre: String, $genreNot: [String],
       $status: MediaStatus, $statusNot: MediaStatus,
       $after: FuzzyDateInt, $before: FuzzyDateInt, $endAfter: FuzzyDateInt,
       $country: CountryCode, $durationGt: Int, $episodesGt: Int) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage }
    media(type: ANIME, isAdult: $isAdult, search: $search, sort: $sort, format: $format,
          format_in: $formatIn, format_not_in: $formatNot, genre: $genre, genre_not_in: $genreNot,
          status: $status, status_not: $statusNot,
          startDate_greater: $after, startDate_lesser: $before, endDate_greater: $endAfter,
          countryOfOrigin: $country, duration_greater: $durationGt, episodes_greater: $episodesGt) {
      id
      isAdult
      format
      status
      genres
      averageScore
      popularity
      startDate { year month day }
      title { romaji english }
      coverImage { large }
      externalLinks { site type }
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

/** fecha de hoy menos N días, como número AAAAMMDD (el formato de fechas de AniList) */
const fuzzyDaysAgo = (days: number): number => {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};

const hasStreaming = (links: any[] | null | undefined): boolean =>
  (links ?? []).some((l) => l?.type === 'STREAMING' && STREAM_RE.test(String(l?.site ?? '')));

const startedRecently = (d: any): boolean => {
  if (!d?.year) return false;
  const t = Date.UTC(d.year, (d.month ?? 1) - 1, d.day ?? 1);
  return Date.now() - t <= NEW_DAYS * 24 * 60 * 60 * 1000;
};

const toRow = (m: any): Row => ({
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
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const body = await req.json().catch(() => ({}));
    const search = String(body.search ?? '')
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
    const page = Math.min(Math.max(parseInt(body.page, 10) || 1, 1), 40);
    const format = pick(body.format, FORMATS);
    const genre = pick(body.genre, GENRES);
    const status = pick(body.status, STATUSES);
    const sort = pick(body.sort, SORTS);
    const y = Number(body.year);
    const year = Number.isInteger(y) && y >= 1950 && y <= new Date().getFullYear() + 2 ? y : 0;
    // "terminados recientemente": animes que finalizaron en los últimos N días (1 a 180)
    const e = Math.floor(Number(body.endedDays));
    const endedDays = e >= 1 && e <= 180 ? e : 0;
    const origin = pick(body.origin, ORIGINS);
    const md = Math.floor(Number(body.minDuration));
    const minDuration = md >= 1 && md <= 60 ? md : 0;        // minutos por episodio
    const me = Math.floor(Number(body.minEpisodes));
    const minEpisodes = me >= 1 && me <= 100 ? me : 0;
    const seriesOnly = body.series === true;                 // solo TV y ONA
    const streaming = body.streaming === true;               // lista del inicio: solo lo que se ve fuera de Japón

    // si no se pide un orden, "terminados" va por fecha de término; lo demás, como siempre
    const effectiveSort =
      sort || (endedDays ? 'END_DATE_DESC' : search ? 'SEARCH_MATCH' : 'POPULARITY_DESC');

    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    // ¿quién llama? Sin usuario válido es un invitado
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

    // el contenido +18 solo sale si la persona lo desbloqueó Y lo pide con el filtro "Solo +18"
    const wantAdult = adult && body.adultOnly === true;

    const baseKey = [
      wantAdult ? 'a' : 's', search.toLowerCase(), format, genre, year, status, effectiveSort,
      endedDays, origin, minDuration, minEpisodes, seriesOnly ? 1 : 0, streaming ? 1 : 0,
    ].join('|');
    // la lista del inicio se guarda completa; el resto, por página
    const key = streaming ? `${baseKey}|all` : `${baseKey}|${page}`;

    const visible = (r: Row) =>
      !!r.image_url && r.format !== 'MUSIC' &&
      (wantAdult || (!r.is_adult && !r.genres.includes('Hentai')));

    const fromIds = async (ids: number[], hasNext: boolean) => {
      const { data } = await sb.from('anime').select(COLS).in('id', ids);
      const byId = new Map((data as Row[] | null ?? []).map((r) => [r.id, r]));
      const items = ids
        .map((id) => byId.get(id))
        // la caché puede tener animes que después se marcaron como +18: se revisa de nuevo
        .filter((r): r is Row => !!r && (wantAdult || (!r.is_adult && !r.genres.includes('Hentai'))));
      return { items, hasNext };
    };

    /** de la lista completa del inicio, la tanda que se pidió */
    const sliceIds = (ids: number[]) =>
      fromIds(ids.slice((page - 1) * PER_PAGE, page * PER_PAGE), ids.length > page * PER_PAGE);

    const { data: cached } = await sb
      .from('anime_cache')
      .select('anime_ids,has_next,fetched_at')
      .eq('key', key)
      .maybeSingle();

    if (cached && Date.now() - new Date(cached.fetched_at).getTime() < TTL_MS) {
      return json(streaming
        ? await sliceIds(cached.anime_ids)
        : await fromIds(cached.anime_ids, cached.has_next));
    }

    /** variables de la consulta a AniList para una tanda */
    const makeVars = (p: number, perPage: number): Record<string, unknown> => {
      const v: Record<string, unknown> = {
        page: p,
        perPage,
        sort: [effectiveSort],
        isAdult: wantAdult,
      };
      if (search) v.search = search;
      if (format) v.format = format;
      if (genre) v.genre = genre;
      if (status) v.status = status;
      if (year) {
        v.after = (year - 1) * 10000 + 9999;   // desde el 1 de enero del año
        v.before = (year + 1) * 10000;         // hasta el 31 de diciembre
      }

      const byDate = sort === 'START_DATE_DESC' || sort === 'START_DATE';
      if (byDate) {
        // "Más recientes" muestra lo ya estrenado; lo anunciado sin estrenar solo sale si lo pides en Emisión
        if (sort === 'START_DATE_DESC' && !status) v.statusNot = 'NOT_YET_RELEASED';
        // deja fuera los que no tienen fecha de estreno
        if (!year) v.after = 10000;
      }

      if (!wantAdult) v.genreNot = ['Hentai'];

      if (endedDays) {
        // finalizados dentro de la ventana, solo series (TV y ONA)
        v.status = 'FINISHED';
        v.endAfter = fuzzyDaysAgo(endedDays);
        v.formatIn = ['TV', 'ONA'];
      } else if (seriesOnly) {
        v.formatIn = ['TV', 'ONA'];
      } else {
        v.formatNot = ['MUSIC'];
      }

      if (origin) v.country = origin;
      if (minDuration) v.durationGt = minDuration - 1;     // AniList compara "mayor que"
      if (minEpisodes) v.episodesGt = minEpisodes - 1;
      return v;
    };

    const fetchAniList = async (p: number, perPage: number) => {
      const res = await fetch(ANILIST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: QUERY, variables: makeVars(p, perPage) }),
      });
      if (!res.ok) {
        console.error('AniList respondió', res.status);
        return null;
      }
      const payload = await res.json().catch(() => null);
      return payload?.data?.Page ?? null;
    };

    // ---------- lista del inicio: se recorren varias tandas hasta juntar suficientes ----------
    if (streaming) {
      const { data: hiddenRows } = await sb.from('hidden_from_home').select('anime_id');
      const hidden = new Set<number>((hiddenRows ?? []).map((r: any) => r.anime_id));

      const kept: any[] = [];
      let reached = false;
      for (let p = 1; p <= MAX_RAW_PAGES && kept.length < HOME_LIST_MAX; p++) {
        const pd = await fetchAniList(p, RAW_PER_PAGE);
        if (!pd) break;
        reached = true;
        for (const m of pd.media as any[]) {
          if (hidden.has(m.id)) continue;
          // se ve fuera de Japón (tiene streaming internacional) o es nuevo (puede que aún no tenga el enlace)
          if (!hasStreaming(m.externalLinks) && !startedRecently(m.startDate)) continue;
          kept.push(m);
        }
        if (!pd.pageInfo?.hasNextPage) break;
      }

      if (!reached) {
        if (cached) return json(await sliceIds(cached.anime_ids));
        return json({ error: 'upstream' }, 502);
      }

      const seen = new Set<number>();
      const rows = kept
        .map(toRow)
        .filter(visible)
        .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
        .slice(0, HOME_LIST_MAX);

      if (rows.length) {
        await sb.from('anime').upsert(rows, { onConflict: 'id' });
        await sb.from('anime_cache').upsert({
          key,
          anime_ids: rows.map((r) => r.id),
          has_next: false,
          fetched_at: new Date().toISOString(),
        });
      }

      return json({
        items: rows.slice((page - 1) * PER_PAGE, page * PER_PAGE),
        hasNext: rows.length > page * PER_PAGE,
      });
    }

    // ---------- catálogo y demás: una tanda por página ----------
    const pageData = await fetchAniList(page, PER_PAGE);

    if (!pageData) {
      if (cached) return json(await fromIds(cached.anime_ids, cached.has_next));
      return json({ error: 'upstream' }, 502);
    }

    const items: Row[] = (pageData.media as any[]).map(toRow).filter(visible);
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