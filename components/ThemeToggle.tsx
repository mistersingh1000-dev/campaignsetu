"use client";
import { useEffect, useState } from "react";
import { chooseTheme } from "@/lib/theme";
import { Icon } from "./Icons";

export default function ThemeToggle() {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setDark(root.classList.contains("dark"));
    read();
    // The clock can also change the theme, so follow the class itself.
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const toggle = () => chooseTheme(!document.documentElement.classList.contains("dark"));

  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="grid h-10 w-10 place-items-center rounded-full border transition-colors hover:border-emerald/50"
      style={{ borderColor: "var(--line)" }}
    >
      {dark ? <Icon.sun className="h-[18px] w-[18px]" /> : <Icon.moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
