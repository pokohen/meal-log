import { useEffect, useState } from "react";
import { DESKTOP_MIN } from "../styles/theme.js";

export function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${DESKTOP_MIN}px)`);
    const sync = () => setIsDesktop(query.matches);
    query.addEventListener("change", sync);
    sync();

    return () => query.removeEventListener("change", sync);
  }, []);

  return isDesktop;
}
