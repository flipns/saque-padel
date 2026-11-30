import Link from "next/link";
import { requirePlayer } from "@/lib/auth";
import { loadBase, loadPairs, loadMatches, pairMap, pairName } from "@/lib/data";
import { CategoryChips, CatDot } from "@/components/ui";
import { dayLabel, groupByDay, isUpcoming } from "@/lib/share";
import { isoToMadridParts } from "@/lib/dates";

const courtText = (c: string) => { const t = c.trim(); const u = t.charAt(0).toUpperCase() + t.slice(1); return /^pista/i.test(t) ? u : `Pista ${t}`; };

/** Agenda de la liga para los jugadores: los partidos ya programados por jugar, del más cercano al más lejano. */
export default async function Proximos({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const sp = await searchParams;
  const { sb, pairIds } = await requirePlayer("/mi-liga/proximos");
  const base = await loadBase(sb);
  if (!base) return null;
  const { season, cats } = base;
  const cat = cats.find((c) => c.id === sp.cat) ?? null;
  const [pairs, matches] = await Promise.all([
    loadPairs(sb, season.id),
    loadMatches(sb, season.id, { categoryId: cat?.id, statuses: ["SCHEDULED"] }),
  ]);
  const pm = pairMap(pairs);
  const catById = new Map(cats.map((c) => [c.id, c]));
  const mine = new Set(pairIds);
  const now = new Date();
  const list = matches.filter((m) => m.scheduledAt && isUpcoming(m.scheduledAt, now)).sort((a, b) => Date.parse(a.scheduledAt!) - Date.parse(b.scheduledAt!));
  const days = groupByDay(list.map((m) => ({ startsAt: m.scheduledAt!, m })));

  return (
    <>
      <h1 style={{ fontSize: "var(--step-2)", fontWeight: 900, textTransform: "uppercase" }}>Próximos partidos</h1>
      <p className="muted" style={{ margin: ".3rem 0 1rem" }}>Los partidos de la liga que ya tienen día y hora. Ven al club a verlos jugar. Los horarios pueden cambiar si los jugadores se ponen de acuerdo en otra fecha.</p>
      <CategoryChips cats={cats} current={cat?.id ?? null} all="Todas" href={(id) => (id ? `/mi-liga/proximos?cat=${id}` : "/mi-liga/proximos")} />
      {days.length === 0 ? (
        <p className="card empty">{cat ? `Todavía no hay partidos programados en ${cat.label}.` : "Todavía no hay partidos programados."} Vuelve a mirar en unos días.</p>
      ) : (
        days.map((g) => (
          <section key={g.date} aria-label={dayLabel(g.date)}>
            <h2 className="dayhead">{dayLabel(g.date)}</h2>
            <div className="matches">
              {g.items.map(({ m }) => {
                const c = catById.get(m.categoryId);
                const isMine = mine.has(m.pairA) || mine.has(m.pairB);
                const inner = (
                  <>
                    <div className="meta">
                      <span><b className="agenda-time">{isoToMadridParts(m.scheduledAt!).time}</b>{m.court?.trim() ? ` · ${courtText(m.court)}` : ""}</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: ".4rem" }}>{c && <CatDot code={c.code} />}{c?.label}{isMine && <b style={{ color: "var(--navy)" }}> · Tu partido</b>}</span>
                    </div>
                    <div className="teams">
                      <span className={`team`}>{pairName(pm.get(m.pairA))}</span><span />
                      <span className={`team`}>{pairName(pm.get(m.pairB))}</span><span />
                    </div>
                  </>
                );
                return isMine
                  ? <Link key={m.id} href={`/mi-liga/partido/${m.id}`} className="match" style={{ borderColor: "var(--navy)" }}>{inner}</Link>
                  : <div key={m.id} className="match">{inner}</div>;
              })}
            </div>
          </section>
        ))
      )}
    </>
  );
}
