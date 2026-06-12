import { useEffect } from "react";
import { initGame } from "./game/game";

export default function App() {
  useEffect(() => {
    initGame();
  }, []);

  return null;
}
