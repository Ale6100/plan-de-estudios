import { useMemo, useState } from "react";
import DatosBase from "./components/DatosBase";
import Grid from "./components/Grid";
import Referencias from "./components/Referencias";
import {
  FiltroEstado,
  getEstadoMateria,
  materias,
} from "./utils/materias";

export default function App() {
  const [incluirCBC, setIncluirCBC] = useState(true);
  const [soloBachiller, setSoloBachiller] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("todos");
  const [mostrarFlechas, setMostrarFlechas] = useState(true);

  const hasCursando = useMemo(
    () => materias.some((m) => getEstadoMateria(m) === "cursando"),
    []
  );

  const handleResetFilters = () => {
    setFiltroEstado("todos");
    setSoloBachiller(false);
  };

  return (
    <div className="min-h-screen bg-[#121417] text-[#E8EAED]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <header className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F3F5]">
            Licenciatura en Ciencias de la Computación
          </h1>
          <p className="text-sm text-[#9AA0A6]">
            Plan de estudios de{" "}
            <a
              className="text-[#8ECAE6] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8ECAE6] rounded-sm"
              href="https://www.linkedin.com/in/alejandro-portaluppi/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Alejandro Portaluppi
            </a>{" "}
            · FCEN, UBA
          </p>
        </header>

        <DatosBase incluirCBC={incluirCBC} setIncluirCBC={setIncluirCBC} />

        <Referencias
          filtroEstado={filtroEstado}
          setFiltroEstado={setFiltroEstado}
          soloBachiller={soloBachiller}
          setSoloBachiller={setSoloBachiller}
          mostrarFlechas={mostrarFlechas}
          setMostrarFlechas={setMostrarFlechas}
          hasCursando={hasCursando}
        />

        <main>
          <Grid
            incluirCBC={incluirCBC}
            soloBachiller={soloBachiller}
            filtroEstado={filtroEstado}
            mostrarFlechas={mostrarFlechas}
            onResetFilters={handleResetFilters}
          />
        </main>
      </div>
    </div>
  );
}
