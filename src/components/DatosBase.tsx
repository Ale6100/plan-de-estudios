import { Dispatch, SetStateAction, useMemo } from "react";
import { esCBC, materias } from "../utils/materias";

interface DatosBaseProps {
  readonly incluirCBC: boolean;
  readonly setIncluirCBC: Dispatch<SetStateAction<boolean>>;
}

export default function DatosBase({ incluirCBC, setIncluirCBC }: DatosBaseProps) {
  const stats = useMemo(() => {
    const scoped = incluirCBC ? materias : materias.filter((m) => !esCBC(m));
    const aprobadas = scoped.filter((m) => m.nota != null);
    const promedio =
      aprobadas.length > 0
        ? aprobadas.reduce((acc, m) => acc + (m.nota ?? 0), 0) / aprobadas.length
        : 0;
    const progresoLicenciatura =
      scoped.length > 0 ? (aprobadas.length / scoped.length) * 100 : 0;

    const bachillerScoped = scoped.filter((m) => m.esBachiller);
    const bachillerAprobadas = bachillerScoped.filter((m) => m.nota != null);
    const progresoBachiller =
      bachillerScoped.length > 0
        ? (bachillerAprobadas.length / bachillerScoped.length) * 100
        : 0;

    return {
      promedio,
      aprobadasCount: aprobadas.length,
      totalCount: scoped.length,
      progresoLicenciatura,
      bachillerAprobadasCount: bachillerAprobadas.length,
      bachillerTotalCount: bachillerScoped.length,
      progresoBachiller,
    };
  }, [incluirCBC]);

  return (
    <section
      aria-label="Resumen académico"
      className="my-6 flex flex-col gap-5 border-y border-[#23272E] py-4 md:flex-row md:items-center md:justify-between"
    >
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div>
          <p className="text-xs text-[#9AA0A6]">Promedio</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#6FD09C]">
            {stats.promedio.toFixed(2)}
          </p>
        </div>

        <div className="min-w-[165px]">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-[#9AA0A6]">Licenciatura</span>
            <span className="tabular-nums text-[#E8EAED]">
              {stats.aprobadasCount}/{stats.totalCount} ·{" "}
              {stats.progresoLicenciatura.toFixed(1)}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progreso de Licenciatura"
            aria-valuenow={Math.round(stats.progresoLicenciatura)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#23272E]"
          >
            <div
              className="h-full rounded-full bg-[#5CC28C] transition-all duration-300 ease-out"
              style={{ width: `${stats.progresoLicenciatura}%` }}
            />
          </div>
        </div>

        <div className="min-w-[165px]" title="Título intermedio">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-[#78B4EA]">Bachiller</span>
            <span className="tabular-nums text-[#E8EAED]">
              {stats.bachillerAprobadasCount}/{stats.bachillerTotalCount} ·{" "}
              {stats.progresoBachiller.toFixed(1)}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progreso del título intermedio de Bachiller"
            aria-valuenow={Math.round(stats.progresoBachiller)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#23272E]"
          >
            <div
              className="h-full rounded-full bg-[#5B9BD5] transition-all duration-300 ease-out"
              style={{ width: `${stats.progresoBachiller}%` }}
            />
          </div>
        </div>
      </div>

      <label
        htmlFor="incluir-cbc"
        className="inline-flex items-center gap-2.5 cursor-pointer select-none self-start md:self-center"
      >
        <span className="relative inline-flex items-center">
          <input
            type="checkbox"
            id="incluir-cbc"
            className="sr-only peer"
            checked={incluirCBC}
            onChange={() => setIncluirCBC((prev) => !prev)}
          />
          <span className="block h-5 w-9 rounded-full border border-[#303640] bg-[#1A1E24] transition-colors peer-checked:border-[#5B9BD5] peer-checked:bg-[#23486A] peer-focus-visible:ring-2 peer-focus-visible:ring-[#5B9BD5] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#121417]" />
          <span className="pointer-events-none absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-[#E8EAED] transition-transform peer-checked:translate-x-4" />
        </span>
        <span className="text-sm text-[#E8EAED]">Incluir CBC</span>
      </label>
    </section>
  );
}
