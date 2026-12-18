import { Dispatch, SetStateAction } from "react";
import { FiltroEstado } from "../utils/materias";

interface ReferenciasProps {
  readonly filtroEstado: FiltroEstado;
  readonly setFiltroEstado: Dispatch<SetStateAction<FiltroEstado>>;
  readonly soloBachiller: boolean;
  readonly setSoloBachiller: Dispatch<SetStateAction<boolean>>;
  readonly mostrarFlechas: boolean;
  readonly setMostrarFlechas: Dispatch<SetStateAction<boolean>>;
  readonly hasCursando: boolean;
}

export default function Referencias({
  filtroEstado,
  setFiltroEstado,
  soloBachiller,
  setSoloBachiller,
  mostrarFlechas,
  setMostrarFlechas,
  hasCursando,
}: ReferenciasProps) {
  const estadoItems: Array<{
    value: Exclude<FiltroEstado, "todos">;
    label: string;
    swatchClass: string;
  }> = [
    {
      value: "aprobada",
      label: "Aprobada",
      swatchClass: "bg-[#14261D] border border-[#285B43]",
    },
    ...(hasCursando || filtroEstado === "cursando"
      ? [
          {
            value: "cursando" as const,
            label: "En curso",
            swatchClass: "bg-[#1E222A] border border-[#9AA0A6]",
          },
        ]
      : []),
    {
      value: "bachiller-pendiente",
      label: "Bachiller (sin aprobar)",
      swatchClass: "bg-[#152334] border border-[#2A4A6E]",
    },
    {
      value: "licenciatura-pendiente",
      label: "Licenciatura (sin aprobar)",
      swatchClass: "bg-[#241E12] border border-[#594622]",
    },
    {
      value: "habilitada",
      label: "Habilitada",
      swatchClass: "bg-[#121417] border border-[#5CC28C]",
    },
  ];

  const toggleEstado = (value: Exclude<FiltroEstado, "todos">) => {
    setFiltroEstado((prev) => (prev === value ? "todos" : value));
  };

  return (
    <section
      aria-label="Referencias y filtros"
      className="mb-5 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div
        role="group"
        aria-label="Filtrar por estado"
        className="flex flex-wrap items-center gap-1.5"
      >
        {estadoItems.map((item) => {
          const active = filtroEstado === item.value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => toggleEstado(item.value)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8EAED] ${
                active
                  ? "border-[#E8EAED]/55 bg-[#22262E] text-[#F1F3F5]"
                  : "border-transparent text-[#9AA0A6] hover:bg-[#1A1E24] hover:text-[#E8EAED]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-sm ${item.swatchClass}`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={soloBachiller}
          onClick={() => setSoloBachiller((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8EAED] ${
            soloBachiller
              ? "border-[#4E8BC4] bg-[#152334] text-[#F1F3F5]"
              : "border-[#23272E] text-[#9AA0A6] hover:border-[#343A44] hover:text-[#E8EAED]"
          }`}
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-sm bg-[#152334] border border-[#4E8BC4]"
          />
          <span>Solo Bachiller</span>
        </button>

        <button
          type="button"
          aria-pressed={mostrarFlechas}
          onClick={() => setMostrarFlechas((prev) => !prev)}
          className={`hidden md:inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8EAED] ${
            mostrarFlechas
              ? "border-[#303640] bg-[#1A1E24] text-[#E8EAED]"
              : "border-[#23272E] text-[#9AA0A6] hover:border-[#343A44] hover:text-[#E8EAED]"
          }`}
        >
          <span>Flechas</span>
        </button>
      </div>
    </section>
  );
}
