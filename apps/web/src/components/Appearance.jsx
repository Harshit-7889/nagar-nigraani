import React, { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { Menu, MenuItem, useMediaQuery } from "@mui/material";
import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";

const Appearance = createContext(null);
const modes = [
  ["light", "Daylight", Sun],
  ["dark", "Pune after dusk", Moon],
  ["system", "Use device setting", Monitor],
];
const key = "nn-appearance";

function preference() {
  try {
    const value = localStorage.getItem(key);
    if (modes.some(([id]) => id === value)) return value;
  } catch { /* Private browsing may block storage. */ }
  return "system";
}

export function AppearanceProvider({ children }) {
  const [mode, setMode] = useState(preference);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)", { noSsr: true });
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  const dark = mode === "dark" || (mode === "system" && systemDark);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#14152b" : "#ffffff";
  }, [dark]);

  React.useEffect(() => {
    const sync = event => {
      if (event.key === key || event.key === null) setMode(preference());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function choose(value) {
    setMode(value);
    try { localStorage.setItem(key, value); } catch { /* Keep the in-memory choice. */ }
  }

  const theme = useMemo(() => createTheme({
    palette: {
      mode: dark ? "dark" : "light",
      primary: dark ? { main: "#ffb477", contrastText: "#29182c" } : { main: "#096faa" },
      background: dark ? { default: "#111225", paper: "#1c1f38" } : { default: "#f7fcff", paper: "#fff" },
      text: dark ? { primary: "#f7f5ff", secondary: "#c0c3df" } : { primary: "#253e55" },
      ...(dark && { success: { main: "#70e0c2" }, error: { main: "#ff8e9e" }, info: { main: "#a5bcff" } }),
    },
    typography: {
      fontFamily: '"Manrope Variable", sans-serif',
      button: { textTransform: "none", fontWeight: 750 },
    },
    shape: { borderRadius: 12 },
    components: {
      MuiButton: { defaultProps: { disableElevation: true } },
      MuiButtonBase: { defaultProps: { disableRipple: reduced } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    },
  }), [dark, reduced]);

  return <Appearance.Provider value={{ mode, dark, choose }}>
    <ThemeProvider theme={theme}>{children}</ThemeProvider>
  </Appearance.Provider>;
}

export function AppearanceSwitch() {
  const { mode, dark, choose } = useContext(Appearance);
  const [anchor, setAnchor] = useState(null);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return <div className="appearance">
    <button type="button" aria-label={label} title={label} onClick={() => choose(dark ? "light" : "dark")}>
      {dark ? <Sun size={18}/> : <Moon size={18}/>}
    </button>
    <button type="button" aria-label="Appearance options" aria-haspopup="menu" aria-expanded={!!anchor}
      title="Appearance options" onClick={event => setAnchor(event.currentTarget)}>
      <ChevronDown size={14}/>
    </button>
    <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}
      MenuListProps={{ "aria-label": "Appearance" }} PaperProps={{ className: "appearance-menu" }}>
      {modes.map(([id, name, Icon]) =>
        <MenuItem key={id} role="menuitemradio" aria-checked={id === mode} selected={id === mode}
          onClick={() => { choose(id); setAnchor(null); }}>
          <Icon size={17}/>{name}{mode === id && <Check size={16}/>}
        </MenuItem>
      )}
    </Menu>
  </div>;
}