import { createClient } from 'npm:@supabase/supabase-js@2';

const ANILIST = 'https://graphql.anilist.co';
const TTL_MS = 6 * 60 * 60 * 1000;
const PAGE_SIZE = 24;         // animes que muestra cada página del catálogo
const MAX_CALLS = 6;          // máximo de llamadas a AniList por petición del catálogo
const MIN_MINUTES = 10;       // menos que esto se considera corto o video promocional
const MIN_POPULARITY = 1000;  // usuarios de AniList que deben tenerlo en su lista (solo al explorar)
const MIN_POPULARITY_NEW = 200; // lo mismo, para estrenos y anuncios
const RAW_PER_PAGE = 50;      // si AniList entrega menos por página, igual funciona: solo da más vueltas
const MAX_RAW_PAGES = 6;      // tandas de AniList que se recorren en cada búsqueda del inicio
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

const FOREIGN_STUDIO_RE = /haoliners|emon|lan studio|foch film|ruo ?hong|colored pencil|sparkly key|g\.?cmay|tencent|bilibili/i;
const HANGUL_RE = /[\uAC00-\uD7AF]/;
const KANA_RE = /[\u3041-\u30FA]/;
const SIMPLIFIED_RE = /[这们个为说时东车门马鸟书长见贝页风飞语话请谁让认识网瘾传动灵剑龙凤爱亲师妈吗么样还过进远运难题头发华专业丝两严丽义乐习乡买产亿从仓仪价众优伟]/;
const PROMO_RE = /\b(PVs?|CMs?|pilot film|promotion(al)?|trailer|teaser)\b/i;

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
       $country: CountryCode, $durationGt: Int, $episodesGt: Int, $popularityGt: Int) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage }
    media(type: ANIME, isAdult: $isAdult, search: $search, sort: $sort, format: $format,
          format_in: $formatIn, format_not_in: $formatNot, genre: $genre, genre_not_in: $genreNot,
          status: $status, status_not: $statusNot,
          startDate_greater: $after, startDate_lesser: $before, endDate_greater: $endAfter,
          countryOfOrigin: $country, duration_greater: $durationGt, episodes_greater: $episodesGt,
          popularity_greater: $popularityGt) {
      id
      isAdult
      format
      status
      genres
      duration
      averageScore
      popularity
      startDate { year month day }
      title { romaji english native }
      synonyms
      countryOfOrigin
      coverImage { large }
      externalLinks { site type }
      studios(isMain: true) { nodes { name } }
    }
  }
}`;

const COLS = 'id,title,image_url,is_adult,year,format,status,genres,score,popularity';

type Row = {
  id: number; title: string; image_url: string; is_adult: boolean; year: number | null;
  format: string | null; status: string | null; genres: string[];
  score: number | null; popularity: number | null;
};

const plain = (s: string): string =>
  s.normalize('NFKD').replace(/[\u0300-\u036f'’`]/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const oneOff = (a: string, b: string): boolean => {
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + (a.length >= b.length ? 1 : 0)) === b.slice(i + (b.length >= a.length ? 1 : 0));
};

const titleOf = (m: any): string =>
  (isForeign(m)
    ? m.title?.english || m.title?.romaji
    : m.title?.romaji || m.title?.english) || 'Sin título';

const matchesSearch = (m: any, search: string): boolean => {
  const words = plain(search).split(' ').filter((w) => w && w !== 'and');
  if (!words.length) return true;

  if (words.length === 1) return plain(titleOf(m)).split(' ').some((p) => p.startsWith(words[0]));
  const names = [m.title?.romaji, m.title?.english, m.title?.native, ...(m.synonyms ?? [])];
  return names.some((name) => {
    const n = plain(String(name ?? ''));
    const parts = n.split(' ');
    return words.every((w) => parts.some((p) => p.startsWith(w) || oneOff(p, w))) ||
      n.replace(/ /g, '').includes(words.join(''));
  });
};

const VERSION = '7';

const isFullTitle = (m: any, search: string): boolean => {
  const words = plain(search).split(' ');
  const names = [m.title?.romaji, m.title?.english, m.title?.native, ...(m.synonyms ?? [])];
  return names.some((name) => {
    const parts = plain(String(name ?? '')).split(' ');
    return parts.length === words.length && parts.every((p, i) => p === words[i] || oneOff(p, words[i]));
  });
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify({ ...(body as object), version: VERSION }), {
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


const fuzzyDaysAgo = (days: number): number => {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};

const hasStreaming = (links: any[] | null | undefined): boolean =>
  (links ?? []).some((l) => l?.type === 'STREAMING' && STREAM_RE.test(String(l?.site ?? '')));

const hasStudio = (m: any): boolean => (m?.studios?.nodes ?? []).length > 0;

const startNum = (d: any): number =>
  d?.year ? d.year * 10000 + (d.month ?? 1) * 100 + (d.day ?? 1) : 0;

const isForeign = (m: any): boolean => {
  const native = String(m.title?.native ?? '');
  return (!!m.countryOfOrigin && m.countryOfOrigin !== 'JP') ||
    HANGUL_RE.test(native) ||
    (!KANA_RE.test(native) && SIMPLIFIED_RE.test(native)) ||
    (m.studios?.nodes ?? []).some((s: any) => FOREIGN_STUDIO_RE.test(String(s?.name ?? '')));
};

const isJunk = (m: any): boolean =>
  (m.duration != null && m.duration < MIN_MINUTES) ||
  PROMO_RE.test(`${m.title?.romaji ?? ''} ${m.title?.english ?? ''}`);

const toRow = (m: any): Row => ({
  id: m.id,
  title: titleOf(m),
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
    const e = Math.floor(Number(body.endedDays));
    const endedDays = e >= 1 && e <= 180 ? e : 0;
    const origin = pick(body.origin, ORIGINS);
    const md = Math.floor(Number(body.minDuration));
    const minDuration = md >= 1 && md <= 60 ? md : 0;
    const me = Math.floor(Number(body.minEpisodes));
    const minEpisodes = me >= 1 && me <= 100 ? me : 0;
    const seriesOnly = body.series === true;
    const streaming = body.streaming === true;
    const intlOnly = body.availability === 'intl';

    const effectiveSort =
      sort || (endedDays ? 'END_DATE_DESC' : search ? 'SEARCH_MATCH' : 'POPULARITY_DESC');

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

    const wantAdult = adult && body.adultOnly === true;

    const baseKey = [
      wantAdult ? 'a' : 's', search.toLowerCase(), format, genre, year, status, effectiveSort,
      endedDays, origin, minDuration, minEpisodes, seriesOnly ? 1 : 0, streaming ? 'h3' : 0,
      intlOnly ? 1 : 0, 'v7',
    ].join('|');
    const key = `${baseKey}|all`;

    const visible = (r: Row) =>
      !!r.image_url && r.format !== 'MUSIC' &&
      (wantAdult || (!r.is_adult && !r.genres.includes('Hentai')));

    const fromIds = async (ids: number[], hasNext: boolean) => {
      const { data } = await sb.from('anime').select(COLS).in('id', ids);
      const byId = new Map((data as Row[] | null ?? []).map((r) => [r.id, r]));
      const items = ids
        .map((id) => byId.get(id))
        .filter((r): r is Row => !!r && (wantAdult || (!r.is_adult && !r.genres.includes('Hentai'))));
      return { items, hasNext };
    };

    const HOME_PAGE = 24;
    const sliceIds = (ids: number[]) =>
      fromIds(ids.slice((page - 1) * HOME_PAGE, page * HOME_PAGE), ids.length > page * HOME_PAGE);

    const { data: cached } = await sb
      .from('anime_cache')
      .select('anime_ids,has_next,next_raw,fetched_at')
      .eq('key', key)
      .maybeSingle();

    const { data: hiddenRows } = await sb.from('hidden_from_home').select('anime_id');
    const hidden = new Set<number>((hiddenRows ?? []).map((r: any) => r.anime_id));

    const isFresh = !!cached && Date.now() - new Date(cached.fetched_at).getTime() < TTL_MS;

    const pageOf = (ids: number[], more: boolean) => {
      const shown = ids.filter((id) => !hidden.has(id));
      return fromIds(
        shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        shown.length > page * PAGE_SIZE || more,
      );
    };

    if (streaming && isFresh) return json(await sliceIds(cached.anime_ids.filter((id: number) => !hidden.has(id))));

    let term = search;

    const makeVars = (p: number, perPage: number, extra: Record<string, unknown> = {}) => {
      const v: Record<string, unknown> = {
        page: p,
        perPage,
        sort: [effectiveSort],
        isAdult: wantAdult,
      };
      if (search) v.search = term;
      if (format) v.format = format;
      if (genre) v.genre = genre;
      if (status) v.status = status;
      if (year) {
        v.after = (year - 1) * 10000 + 9999;
        v.before = (year + 1) * 10000;
      }

      const byDate = sort === 'START_DATE_DESC' || sort === 'START_DATE';
      if (byDate) {
        if (sort === 'START_DATE_DESC' && !status) v.statusNot = 'NOT_YET_RELEASED';
        if (!year) v.after = 10000;
      }

      if (!wantAdult) v.genreNot = ['Hentai'];

      if (endedDays) {
        v.status = 'FINISHED';
        v.endAfter = fuzzyDaysAgo(endedDays);
        v.formatIn = ['TV', 'ONA'];
      } else if (seriesOnly) {
        v.formatIn = ['TV', 'ONA'];
      } else {
        v.formatNot = ['MUSIC'];
      }

      if (origin && !(search && origin === 'JP')) v.country = origin;
      if (minDuration && !streaming) v.durationGt = minDuration - 1;
      if (minEpisodes) v.episodesGt = minEpisodes - 1;
      if (intlOnly && !search && !streaming && !endedDays) {
        const recent = status === 'RELEASING' || status === 'NOT_YET_RELEASED' ||
          sort === 'START_DATE_DESC' || year >= new Date().getFullYear() - 1;
        v.popularityGt = recent ? MIN_POPULARITY_NEW : MIN_POPULARITY;
      }
      return { ...v, ...extra };
    };

    const fetchAniList = async (p: number, perPage: number, extra: Record<string, unknown> = {}) => {
      const res = await fetch(ANILIST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: QUERY, variables: makeVars(p, perPage, extra) }),
      });
      if (!res.ok) {
        console.error('AniList respondió', res.status);
        return null;
      }
      const payload = await res.json().catch(() => null);
      return payload?.data?.Page ?? null;
    };

    const cutoff = fuzzyDaysAgo(NEW_DAYS);

    if (streaming) {
      const longEnough = (m: any) => !minDuration || m.duration == null || m.duration >= minDuration;

      const scan = async (extra: Record<string, unknown>, accept: (m: any) => boolean) => {
        const out: any[] = [];
        let failed = false;
        for (let p = 1; p <= MAX_RAW_PAGES && out.length < HOME_LIST_MAX; p++) {
          const pd = await fetchAniList(p, RAW_PER_PAGE, extra);
          if (!pd) {
            failed = true;
            break;
          }
          for (const m of pd.media as any[]) {
            if (!hidden.has(m.id) && hasStudio(m) && longEnough(m) && !isJunk(m) &&
                !(origin === 'JP' && isForeign(m)) && accept(m)) out.push(m);
          }
          if (!pd.pageInfo?.hasNextPage) break;
        }
        return { out, failed };
      };

      const fresh = await scan({ sort: ['START_DATE_DESC'], after: cutoff }, () => true);
      const older = await scan(
        { sort: ['POPULARITY_DESC'], before: cutoff },
        (m) => hasStreaming(m.externalLinks),
      );
      const failed = fresh.failed || older.failed;

      if (failed && cached) return json(await sliceIds(cached.anime_ids));

      const seen = new Set<number>();
      const rows = [...fresh.out, ...older.out]
        .map(toRow)
        .filter(visible)
        .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
        .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
        .slice(0, HOME_LIST_MAX);

      if (failed && rows.length === 0) return json({ error: 'upstream' }, 502);

      if (rows.length) {
        await sb.from('anime').upsert(rows, { onConflict: 'id' });
        if (!failed) {
          await sb.from('anime_cache').upsert({
            key,
            anime_ids: rows.map((r) => r.id),
            has_next: false,
            fetched_at: new Date().toISOString(),
          });
        }
      }

      return json({
        items: rows.slice((page - 1) * HOME_PAGE, page * HOME_PAGE),
        hasNext: rows.length > page * HOME_PAGE,
      });
    }

    const accept = (m: any) =>
      !hidden.has(m.id) && !isJunk(m) &&
      !(origin === 'JP' && isForeign(m) &&
        !(search && (plain(titleOf(m)).startsWith(plain(search)) || isFullTitle(m, search)))) &&
      (!search || matchesSearch(m, search)) &&
      (!!search || hasStudio(m));

    const ids: number[] = isFresh ? [...cached.anime_ids] : [];
    const seen = new Set<number>(ids);
    let nextRaw: number = isFresh ? cached.next_raw : 1;
    let more: boolean = isFresh ? cached.has_next : true;
    let calls = 0;
    let failed = false;
    const enough = () => ids.filter((id) => !hidden.has(id)).length > page * PAGE_SIZE;

    const fill = async () => {
      while (more && !enough() && calls < MAX_CALLS) {
        const pd = await fetchAniList(nextRaw, RAW_PER_PAGE);
        calls++;
        if (!pd) {
          failed = true;
          break;
        }
        const rows: Row[] = (pd.media as any[])
          .filter(accept)
          .map(toRow)
          .filter(visible)
          .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
        if (rows.length) {
          await sb.from('anime').upsert(rows, { onConflict: 'id' });
          ids.push(...rows.map((r) => r.id));
        }
        more = !!pd.pageInfo?.hasNextPage;
        nextRaw++;
      }
    };
    await fill();

    const first = plain(search).split(' ')[0] ?? '';
    if (!failed && !more && !ids.length && first.length >= 3 && plain(search) !== first) {
      term = first;
      nextRaw = 1;
      more = true;
      await fill();
      more = false;
    }

    if (failed && ids.length <= (page - 1) * PAGE_SIZE) {
      if (cached) return json(await pageOf(cached.anime_ids, cached.has_next));
      return json({ error: 'upstream' }, 502);
    }

    if (calls > 0 && nextRaw > 1) {
      await sb.from('anime_cache').upsert({
        key,
        anime_ids: ids,
        has_next: more,
        next_raw: nextRaw,
        fetched_at: isFresh ? cached.fetched_at : new Date().toISOString(),
      });
    }

    return json(await pageOf(ids, more));
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});