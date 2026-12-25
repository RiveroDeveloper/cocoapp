import { useMemo } from "react";
import type { FincaVista } from "../types/domain";

export const useProfileStats = (finca: FincaVista) =>
  useMemo(
    () => [
      { label: "Lotes", value: finca.lotes.filter((l) => l.feature).length },
      { label: "Árboles", value: finca.arboles.length },
      { label: "Frutos", value: finca.total },
    ],
    [finca]
  );
