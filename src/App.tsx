import { useEffect, useState } from "react";
import { AUTH_REQUIRED_EVENT } from "./lib/api";
import { FlowPage } from "./components/FlowPage";
import { Home } from "./components/Home";
import { LoginScreen } from "./components/LoginScreen";

type AuthState = "checking" | "in" | "out";

export default function App() {
  return location.pathname === "/flow" ? <FlowPage /> : <AuthenticatedApp />;
}

function AuthenticatedApp() {
  const [auth, setAuth] = useState<AuthState>("checking");

  useEffect(() => {
    fetch("/api/session").then((r) => setAuth(r.ok ? "in" : "out"));
    const onRequired = () => setAuth("out");
    window.addEventListener(AUTH_REQUIRED_EVENT, onRequired);
    return () => window.removeEventListener(AUTH_REQUIRED_EVENT, onRequired);
  }, []);

  if (auth === "checking") return null;
  if (auth === "out") return <LoginScreen onSuccess={() => setAuth("in")} />;
  return <Home />;
}
