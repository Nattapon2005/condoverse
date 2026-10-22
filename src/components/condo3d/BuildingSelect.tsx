"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Building2, Check, ChevronDown, Layers } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import "./building-select.css";

type Option = { value: string; label: string; description: string };

export function BuildingSelect({ value, options, onChange }: {
  value: string; options: Option[]; onChange: (value: string) => void;
}) {
  const id = useId();
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = Math.max(0, options.findIndex(option => option.value === value));
  const [active, setActive] = useState(selected);
  const search = useRef({ value: "", time: 0 });

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const list = root.current?.querySelector<HTMLElement>("[role=listbox]");
    const item = list?.children[active] as HTMLElement | undefined;
    if (!list || !item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [active, open]);

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    setOpen(false);
    if (option.value !== value) onChange(option.value);
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key;
    if (key === "Tab") { setOpen(false); return; }
    if (key === "Escape") { setOpen(false); event.preventDefault(); return; }
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(key)) {
      event.preventDefault();
      if (key === "Enter" || key === " ") {
        if (open) choose(active);
        else { setActive(selected); setOpen(true); }
      } else {
        setActive(key === "Home" ? 0 : key === "End" ? options.length - 1 : !open ? selected : Math.max(0, Math.min(options.length - 1, active + (key === "ArrowDown" ? 1 : -1))));
        setOpen(true);
      }
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      search.current.value = now - search.current.time > 700 ? key : search.current.value + key;
      search.current.time = now;
      const match = options.findIndex(option => option.label.toLowerCase().startsWith(search.current.value.toLowerCase()));
      if (match >= 0) { setActive(match); setOpen(true); }
    }
  }

  if (!options.length) return null;
  return <div className="building-select" ref={root}>
    <span className="building-select-label" id={`${id}-label`}>Building <span>SELECT LOCATION</span></span>
    <button type="button" className="building-select-trigger" role="combobox" aria-labelledby={`${id}-label ${id}-value`}
      aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? `${id}-list` : undefined}
      aria-activedescendant={open ? `${id}-${active}` : undefined} onKeyDown={keyboard}
      onBlur={event => { if (!root.current?.contains(event.relatedTarget)) setOpen(false); }}
      onClick={() => { setActive(selected); setOpen(!open); }}>
      <span className="building-select-icon"><Building2 size={20} aria-hidden="true" /></span>
      <span className="building-select-value" id={`${id}-value`}><strong>{options[selected].label}</strong><small><Layers size={12} aria-hidden="true" />{options[selected].description}</small></span>
      <ChevronDown size={17} className="building-select-chevron" aria-hidden="true" />
    </button>
    <AnimatePresence>{open && <motion.div className="building-select-menu" key="menu"
      initial={{ opacity: 0, y: reduced ? 0 : -6 }} animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduced ? 0 : -4 }} transition={{ duration: reduced ? 0 : .16 }}>
      <div className="building-select-caption">Choose a building <span>{options.length} {options.length === 1 ? "option" : "options"}</span></div>
      <ul id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`}>
        {options.map((option, index) => <li key={option.value} id={`${id}-${index}`} role="option" aria-selected={selected === index}
          data-active={index === active} onPointerMove={() => setActive(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}>
          <Building2 size={18} aria-hidden="true" /><span><strong>{option.label}</strong><small>{option.description}</small></span>
          {index === selected && <Check size={17} className="building-select-check" aria-hidden="true" />}
        </li>)}
      </ul>
    </motion.div>}</AnimatePresence>
  </div>;
}
