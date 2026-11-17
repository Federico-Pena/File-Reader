import { useEffect } from "react";
import { Layout } from "@/app/Layout";

function App() {
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    // Package for console in mobile
    import("eruda").then(({ default: eruda }) => eruda.init());
  }, []);

  return <Layout />;
}

export default App;
