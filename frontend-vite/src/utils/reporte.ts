import type { FincaVista } from "../types/domain";
import { NOMBRE_ESTADO } from "./estados";

const celda = (valor: string | number) => {
  let t = String(valor);
  // Evita que una hoja de cálculo interprete un nombre como fórmula.
  if (typeof valor === "string" && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** Una fila por fruto. Punto y coma y BOM para que Excel en español lo abra bien. */
export function crearCsv(finca: FincaVista): string {
  const filas: (string | number)[][] = [
    ["Finca", "Lote", "Cultivo", "Árbol", "Fruto", "Especie", "Estado", "Latitud", "Longitud"],
  ];
  const fincaDe = new Map(finca.lotes.map((l) => [l.id, l.finca]));
  for (const a of finca.arboles) {
    for (const f of a.frutos) {
      filas.push([
        fincaDe.get(a.loteId ?? "") ?? "",
        a.lote,
        a.cultivo,
        a.nombre,
        f.id,
        f.especie,
        NOMBRE_ESTADO[f.estado],
        a.posicion?.[0] ?? "",
        a.posicion?.[1] ?? "",
      ]);
    }
  }
  return "\uFEFF" + filas.map((f) => f.map(celda).join(";")).join("\r\n");
}

export function descargarReporte(finca: FincaVista, muestra: boolean) {
  const url = URL.createObjectURL(new Blob([crearCsv(finca)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `cocoaapp${muestra ? "-muestra" : ""}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
