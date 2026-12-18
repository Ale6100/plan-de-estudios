import { useEffect, useMemo, useRef, useState } from "react";
import {
  esCBC,
  EstadoMateria,
  FiltroEstado,
  getDestrabaDirectas,
  getEstadoMateria,
  getPrerrequisitosDirectos,
  IMateria,
  materias,
} from "../utils/materias";
import CorrelativasOverlay from "./CorrelativasOverlay";

interface GridProps {
  readonly incluirCBC: boolean;
  readonly soloBachiller: boolean;
  readonly filtroEstado: FiltroEstado;
  readonly mostrarFlechas: boolean;
  readonly onResetFilters: () => void;
}

interface CuatrimestreGrupo {
  readonly rowIndex: number;
  readonly titulo: string;
  readonly ids: readonly number[];
}

const CUATRIMESTRES_CARRERA: readonly CuatrimestreGrupo[] = [
  { rowIndex: 1, titulo: "1° año · 1° C", ids: [2, 3] },
  { rowIndex: 2, titulo: "1° año · 2° C", ids: [4, 5] },
  { rowIndex: 3, titulo: "2° año · 1° C", ids: [6, 7, 8] },
  { rowIndex: 4, titulo: "2° año · 2° C", ids: [9, 10, 11] },
  { rowIndex: 5, titulo: "3° año · 1° C", ids: [12, 13, 14] },
  { rowIndex: 6, titulo: "3° año · 2° C", ids: [15, 16, 17] },
  { rowIndex: 7, titulo: "4° año · 1° C", ids: [18, 19, 20] },
  { rowIndex: 8, titulo: "4° año · 2° C", ids: [21, 24, 22, 23] },
];

function getCardSurface(materia: IMateria, estado: EstadoMateria): string {
  if (estado === "aprobada") return "bg-[#14261D] border-[#285B43]";
  if (estado === "cursando") return "bg-[#1E222A] border-[#9AA0A6]";

  const bg = materia.esBachiller ? "bg-[#152334]" : "bg-[#241E12]";
  const border =
    estado === "habilitada"
      ? "border-[#5CC28C]"
      : materia.esBachiller
        ? "border-[#2A4A6E]"
        : "border-[#594622]";

  return `${bg} ${border}`;
}

export default function Grid({
  incluirCBC,
  soloBachiller,
  filtroEstado,
  mostrarFlechas,
  onResetFilters,
}: GridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const materiasById = useMemo(
    () => new Map(materias.map((m) => [m.id, m])),
    []
  );

  const matchesFilters = useMemo(() => {
    return (materia: IMateria) => {
      if (!incluirCBC && esCBC(materia)) return false;
      if (soloBachiller && !materia.esBachiller) return false;
      if (filtroEstado === "todos") return true;
      if (filtroEstado === "bachiller-pendiente") {
        return materia.esBachiller && materia.nota == null;
      }
      if (filtroEstado === "licenciatura-pendiente") {
        return !materia.esBachiller && materia.nota == null;
      }
      return getEstadoMateria(materia) === filtroEstado;
    };
  }, [incluirCBC, soloBachiller, filtroEstado]);

  const cbcItems = useMemo(
    () => materias.filter((m) => esCBC(m) && matchesFilters(m)),
    [matchesFilters]
  );

  const cbcVisible = cbcItems.length > 0;

  const carreraGrupos = useMemo(() => {
    return CUATRIMESTRES_CARRERA.map((grupo) => ({
      ...grupo,
      items: grupo.ids
        .map((id) => materiasById.get(id))
        .filter((m): m is IMateria => m !== undefined)
        .filter(matchesFilters),
    })).filter((g) => g.items.length > 0);
  }, [materiasById, matchesFilters]);

  const visibleCarreraIds = useMemo(() => {
    const ids = new Set<number>();
    for (const g of carreraGrupos) {
      for (const m of g.items) ids.add(m.id);
    }
    return ids;
  }, [carreraGrupos]);

  const effectiveSelectedId =
    selectedId !== null && visibleCarreraIds.has(selectedId) ? selectedId : null;
  const effectiveHoveredId =
    hoveredId !== null && visibleCarreraIds.has(hoveredId) ? hoveredId : null;
  const activeId = effectiveSelectedId ?? effectiveHoveredId;

  useEffect(() => {
    if (selectedId !== null && !visibleCarreraIds.has(selectedId)) {
      setSelectedId(null);
    }
  }, [selectedId, visibleCarreraIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const prereqIds = useMemo(
    () =>
      activeId !== null ? new Set(getPrerrequisitosDirectos(activeId)) : new Set<number>(),
    [activeId]
  );

  const unlockIds = useMemo(
    () =>
      activeId !== null ? new Set(getDestrabaDirectas(activeId)) : new Set<number>(),
    [activeId]
  );

  const selectedMateria =
    effectiveSelectedId !== null ? materiasById.get(effectiveSelectedId) ?? null : null;

  const selectedPrereqs = useMemo(() => {
    if (!selectedMateria) return { needsCBC: false, materias: [] as IMateria[] };
    const reqs = selectedMateria.correlativaCon;
    const needsCBC = reqs.some((id) => id < 2);
    const carreraReqs = reqs
      .filter((id) => id >= 2)
      .map((id) => materiasById.get(id))
      .filter((m): m is IMateria => m !== undefined);
    return { needsCBC, materias: carreraReqs };
  }, [selectedMateria, materiasById]);

  const selectedUnlocks = useMemo(() => {
    if (!selectedMateria) return [] as IMateria[];
    return getDestrabaDirectas(selectedMateria.id)
      .map((id) => materiasById.get(id))
      .filter((m): m is IMateria => m !== undefined);
  }, [selectedMateria, materiasById]);

  const toggleSelect = (id: number) => {
    setSelectedId((prev) => (prev === id ? null : id));
  };

  const renderCBCCard = (materia: IMateria) => {
    const estado = getEstadoMateria(materia);

    return (
      <article
        key={materia.id}
        className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 ${getCardSurface(
          materia,
          estado
        )}`}
      >
        <span className="text-[13px] font-medium leading-snug text-[#E8EAED]">
          {materia.nombre}
        </span>
        <span className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
          <span
            title={`${materia.horasSemanales} horas semanales`}
            className="text-[#8E95A0]"
          >
            {materia.horasSemanales}h
          </span>
          {materia.nota != null ? (
            <span
              aria-label={`Nota final ${materia.nota}`}
              className="font-semibold text-[#6FD09C]"
            >
              {materia.nota}
            </span>
          ) : (
            <span className="sr-only">{estado}</span>
          )}
        </span>
      </article>
    );
  };

  const renderCarreraCard = (materia: IMateria, rowIndex: number) => {
    const estado = getEstadoMateria(materia);
    const isActive = activeId === materia.id;
    const isSelected = effectiveSelectedId === materia.id;
    const isPrereq = prereqIds.has(materia.id);
    const isUnlock = unlockIds.has(materia.id);
    const isDimmed = activeId !== null && !isActive && !isPrereq && !isUnlock;

    let relationRing = "";
    let relationTag: { label: string; colorClass: string } | null = null;
    if (isActive) {
      relationRing = "ring-2 ring-[#E8EAED]/80";
    } else if (isPrereq) {
      relationRing = "ring-2 ring-[#F0B45A]";
      relationTag = { label: "Requiere", colorClass: "text-[#F0B45A]" };
    } else if (isUnlock) {
      relationRing = "ring-2 ring-[#6FD09C]";
      relationTag = { label: "Destraba", colorClass: "text-[#6FD09C]" };
    }

    const cardSurface = getCardSurface(materia, estado);

    const linkTextClass =
      estado === "aprobada"
        ? "text-[#9AE0BA]"
        : materia.esBachiller
          ? "text-[#93C9F2]"
          : "text-[#F2C97D]";

    return (
      <article
        key={materia.id}
        data-node-id={materia.id}
        data-row-index={rowIndex}
        onMouseEnter={() => setHoveredId(materia.id)}
        onMouseLeave={() =>
          setHoveredId((prev) => (prev === materia.id ? null : prev))
        }
        className={`relative z-10 flex flex-col justify-between rounded-md border transition-opacity duration-150 ${cardSurface} ${relationRing} ${
          isDimmed ? "opacity-35" : "opacity-100"
        }`}
      >
        <div className="flex flex-1 flex-col gap-2 p-3.5">
          <div className="flex w-full items-start justify-between gap-3">
            <h3 className="text-[14.5px] font-medium leading-snug text-[#F1F3F5]">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleSelect(materia.id)}
                className="text-left after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#E8EAED]"
              >
                {materia.nombre}
              </button>
            </h3>

            {relationTag ? (
              <span
                className={`shrink-0 text-[11px] font-medium ${relationTag.colorClass}`}
              >
                {relationTag.label}
              </span>
            ) : materia.nota != null ? (
              <span
                aria-label={`Nota final ${materia.nota}`}
                className="shrink-0 text-sm font-semibold tabular-nums text-[#6FD09C]"
              >
                {materia.nota}
              </span>
            ) : estado === "habilitada" ? (
              <span className="shrink-0 text-[11px] font-medium text-[#6FD09C]">
                Habilitada
              </span>
            ) : estado === "cursando" ? (
              <span className="shrink-0 text-[11px] font-medium text-[#E6B96E]">
                Cursando
              </span>
            ) : (
              <span className="sr-only">Pendiente</span>
            )}
          </div>

          <div className="mt-auto flex items-center justify-between gap-2.5 pt-1 text-xs">
            <span
              title={`${materia.horasSemanales} horas semanales`}
              className="tabular-nums text-[#8E95A0]"
            >
              {materia.horasSemanales}h
            </span>
            {materia.esBachiller && (
              <span className="text-[11px] text-[#7EB6E8]">Bachiller</span>
            )}
          </div>
        </div>

        {materia.enlaces && materia.enlaces.length > 0 && (
          <div className="relative z-10 flex flex-wrap gap-x-3 gap-y-1 border-t border-white/10 px-3.5 py-2 text-xs">
            {materia.enlaces.map((info) => (
              <a
                key={info.text}
                href={info.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkTextClass} rounded-sm hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-current`}
              >
                {info.text}
              </a>
            ))}
          </div>
        )}
      </article>
    );
  };

  if (!cbcVisible && carreraGrupos.length === 0) {
    return (
      <div className="rounded-md border border-[#23272E] bg-[#16191D] px-6 py-10 text-center">
        <p className="text-sm text-[#9AA0A6]">
          No hay materias para los filtros seleccionados.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-3 rounded-md border border-[#303640] bg-[#1A1E24] px-3 py-1.5 text-xs text-[#E8EAED] hover:border-[#5B9BD5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8EAED]"
        >
          Limpiar filtros
        </button>
      </div>
    );
  }

  const layoutKey = `${incluirCBC}-${soloBachiller}-${filtroEstado}-${cbcItems.length}-${visibleCarreraIds.size}-${effectiveSelectedId ?? "none"}`;

  return (
    <div className="space-y-4">
      {selectedMateria && (
        <div
          role="region"
          aria-live="polite"
          aria-label="Correlatividades de la materia seleccionada"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#2C313A] bg-[#181B20] px-3.5 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-medium text-[#F1F3F5]">
              {selectedMateria.nombre}
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#F0B45A]">Requiere:</span>
              {!selectedPrereqs.needsCBC &&
                selectedPrereqs.materias.length === 0 && (
                  <span className="text-[#8E95A0]">—</span>
                )}
              {selectedPrereqs.needsCBC && (
                <span className="rounded border border-[#5B9BD5]/40 bg-[#5B9BD5]/10 px-2 py-0.5 text-[#8ECAE6]">
                  CBC
                </span>
              )}
              {selectedPrereqs.materias.map((req) =>
                visibleCarreraIds.has(req.id) ? (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedId(req.id)}
                    className="rounded border border-[#F0B45A]/40 bg-[#F0B45A]/10 px-2 py-0.5 text-[#F6CB83] hover:border-[#F0B45A] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F0B45A]"
                  >
                    {req.nombre}
                  </button>
                ) : (
                  <span
                    key={req.id}
                    title="Oculta por los filtros actuales"
                    className="rounded border border-[#2C313A] bg-[#14171B] px-2 py-0.5 text-[#8E95A0]"
                  >
                    {req.nombre}
                  </span>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6FD09C]">Destraba:</span>
              {selectedUnlocks.length === 0 ? (
                <span className="text-[#8E95A0]">—</span>
              ) : (
                selectedUnlocks.map((dst) =>
                  visibleCarreraIds.has(dst.id) ? (
                    <button
                      key={dst.id}
                      type="button"
                      onClick={() => setSelectedId(dst.id)}
                      className="rounded border border-[#6FD09C]/40 bg-[#6FD09C]/10 px-2 py-0.5 text-[#9AE0BA] hover:border-[#6FD09C] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#6FD09C]"
                    >
                      {dst.nombre}
                    </button>
                  ) : (
                    <span
                      key={dst.id}
                      title="Oculta por los filtros actuales"
                      className="rounded border border-[#2C313A] bg-[#14171B] px-2 py-0.5 text-[#8E95A0]"
                    >
                      {dst.nombre}
                    </span>
                  )
                )
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Limpiar selección"
            onClick={() => setSelectedId(null)}
            className="rounded px-1.5 py-0.5 text-sm leading-none text-[#9AA0A6] hover:bg-[#22262E] hover:text-[#F1F3F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8EAED]"
          >
            ×
          </button>
        </div>
      )}

      <div ref={containerRef} className="relative px-0 py-2 md:px-6">
        <CorrelativasOverlay
          containerRef={containerRef}
          visibleIds={visibleCarreraIds}
          cbcVisible={cbcVisible}
          activeId={activeId}
          mostrarFlechas={mostrarFlechas}
          layoutKey={layoutKey}
        />

        {cbcVisible && (
          <section
            aria-label="CBC"
            data-node-id="cbc"
            data-row-index={0}
            className={`relative z-10 mb-12 rounded-lg border border-[#5B9BD5]/30 bg-[#161A20] p-3.5 transition-opacity duration-150 ${
              activeId !== null
                ? prereqIds.has(-4)
                  ? "ring-2 ring-[#F0B45A] opacity-100"
                  : "opacity-35"
                : "opacity-100"
            }`}
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="text-xs font-medium text-[#E8EAED]">CBC</h2>
              <span className="text-[11px] text-[#7EB6E8]">Bachiller</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
              {cbcItems.map((m) => renderCBCCard(m))}
            </div>
          </section>
        )}

        <div>
          {carreraGrupos.map((grupo) => (
            <section
              key={grupo.rowIndex}
              aria-label={grupo.titulo}
              className="mb-12 last:mb-0"
            >
              <div className="relative z-10 mb-3 flex items-center gap-3">
                <h2 className="bg-[#121417] pr-2 text-xs font-medium text-[#9AA0A6]">
                  {grupo.titulo}
                </h2>
                <div className="h-px flex-1 bg-[#22262E]" />
              </div>

              <div
                className={`grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:gap-x-8 ${
                  grupo.ids.length === 4 ? "" : "md:grid-cols-3"
                }`}
              >
                {grupo.items.map((m) => renderCarreraCard(m, grupo.rowIndex))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
