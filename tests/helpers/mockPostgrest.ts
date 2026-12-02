/**
 * A minimal stand-in for PostgREST, used by the tiered-search tests so the
 * shared-cloud tier can be exercised without touching a real Supabase
 * project.
 *
 * It understands just enough of the API for the app:
 *   GET  /rest/v1/<table>?select=…&order=…&limit=…&or=(name.ilike.*word*,…)
 *   POST /rest/v1/<table>?on_conflict=normalized_name
 */

export interface MockRow {
  id: number;
  name: string;
  normalized_name: string;
  [key: string]: unknown;
}

export interface MockServer {
  url: string;
  rows: Record<string, MockRow[]>;
  stop: () => void;
}

function normalize(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function startMockPostgrest(): MockServer {
  const rows: Record<string, MockRow[]> = {
    shared_dishes: [],
    shared_exercises: [],
  };
  let nextId = 1;

  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const match = url.pathname.match(/^\/rest\/v1\/(\w+)$/);
      if (!match) return new Response('not found', { status: 404 });
      const table = match[1];
      if (!rows[table]) {
        return new Response(
          JSON.stringify({
            code: 'PGRST205',
            message: `Could not find the table 'public.${table}' in the schema cache`,
          }),
          { status: 404, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (req.method === 'GET') {
        const filter = url.searchParams.get('or');
        let list = rows[table];
        if (filter) {
          const words = (filter.match(/\*([^*]+)\*/g) || []).map((w) =>
            w.slice(1, -1).toLowerCase()
          );
          list = list.filter((row) =>
            words.some(
              (word) =>
                String(row.name).toLowerCase().includes(word) ||
                String(row.normalized_name).includes(word)
            )
          );
        }
        const limit = Number(url.searchParams.get('limit') || 20);
        list = [...list]
          .sort((a, b) => (a.created_at! < b.created_at! ? 1 : -1))
          .slice(0, limit);
        return new Response(JSON.stringify(list), {
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (req.method === 'POST') {
        const body = await req.json();
        const conflict = url.searchParams.get('on_conflict');
        const incoming = Array.isArray(body) ? body : [body];
        const saved: MockRow[] = [];
        for (const row of incoming) {
          const normalized =
            (row.normalized_name as string) || normalize(String(row.name));
          const existing = rows[table].find((r) => r.normalized_name === normalized);
          if (existing && conflict) {
            Object.assign(existing, row, { normalized_name: normalized });
            saved.push(existing);
          } else {
            const created: MockRow = {
              id: nextId++,
              ...row,
              normalized_name: normalized,
              created_at: new Date().toISOString(),
            } as MockRow;
            rows[table].push(created);
            saved.push(created);
          }
        }
        return new Response(JSON.stringify(saved), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response('method not allowed', { status: 405 });
    },
  });

  return {
    url: server.url.toString().replace(/\/+$/, ''),
    rows,
    stop: () => server.stop(true),
  };
}
