import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import Landing from "./pages/Landing.jsx";
import Setup from "./pages/Setup.jsx";
import Experience from "./pages/Experience.jsx";

function usePath() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const navigate = (to) => {
    if (to !== window.location.pathname) {
      window.history.pushState({}, "", to);
      setPath(to);
      window.scrollTo(0, 0);
    }
  };
  return [path, navigate];
}

export default function App() {
  const [path, navigate] = usePath();
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const c = await api.getConfig();
      setConfig(c);
    } catch {
      setConfig(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  if (loading) {
    return (
      <div className="boot-screen">
        <div className="boot-heart">♥</div>
      </div>
    );
  }

  if (path.startsWith("/setup")) {
    return <Setup config={config} onSaved={setConfig} navigate={navigate} />;
  }

  if (path.startsWith("/experience")) {
    if (!config?.ready) {
      return <Landing config={config} navigate={navigate} notReady />;
    }
    return <Experience config={config} navigate={navigate} />;
  }

  return <Landing config={config} navigate={navigate} />;
}
