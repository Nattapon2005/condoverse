"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { BedDouble, Check, ChevronDown, LayoutGrid, MapPin, Wallet } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import "./filter-select.css";

type Option = { value: string; label: string; description?: string };
type Props = {
  name: string;
  label: string;
  icon: "location" | "price" | "bedrooms" | "type";
  defaultValue: string;
  options: Option[];
};
const icons = { location: MapPin, price: Wallet, bedrooms: BedDouble, type: LayoutGrid };

export default function FilterSelect({ name, label, icon, defaultValue, options }: Props) {
  const id = useId();
  const reduced = useReducedMotion();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const selected = Math.max(0, options.findIndex(option => option.value === value));
  const [active, setActive] = useState(selected);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const search = useRef({ text: "", time: 0 });
  const Icon = icons[icon];

  useEffect(() => {
    if (!open) return;
    function outside(event: MouseEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("click", outside);
    return () => document.removeEventListener("click", outside);
  }, [open]);

  useEffect(() => {
    if (open) optionRefs.current[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function choose(index: number) {
    setValue(options[index].value);
    setActive(index);
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key;
    if (key === "Tab") {
      if (open) choose(active);
      return;
    }
    if (key === "Escape") {
      if (open) { event.preventDefault(); setOpen(false); }
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(key)) {
      event.preventDefault();
      if (key === "Enter" || key === " ") {
        if (open) choose(active);
        else { setActive(selected); setOpen(true); }
      } else {
        const next = key === "Home" ? 0 : key === "End" ? options.length - 1
          : !open ? selected : Math.max(0, Math.min(options.length - 1, active + (key === "ArrowDown" ? 1 : -1)));
        setActive(next);
        setOpen(true);
      }
      return;
    }
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const now = Date.now();
      search.current.text = now - search.current.time > 700 ? key : search.current.text + key;
      search.current.time = now;
      const match = options.findIndex(option => option.label.toLowerCase().startsWith(search.current.text.toLowerCase()));
      if (match >= 0) { setActive(match); setOpen(true); }
    }
  }

  return (
    <div className="collection-select" ref={root} data-open={open} data-selected={!!value}>
      <label id={id + "-label"} htmlFor={id}>{label}</label>
      <input type="hidden" name={name} value={options[selected].value} />
      <button id={id} ref={trigger} className="collection-select-trigger" type="button" role="combobox"
        aria-labelledby={id + "-label"} aria-haspopup="listbox" aria-expanded={open}
        aria-controls={open ? id + "-list" : undefined}
        aria-activedescendant={open ? id + "-option-" + active : undefined}
        onKeyDown={onKeyDown}
        onClick={() => { setActive(selected); setOpen(!open); }}>
        <Icon className="collection-select-icon" size={18} aria-hidden="true" />
        <span title={options[selected].label}>{options[selected].label}</span>
        <ChevronDown className="collection-select-chevron" size={16} aria-hidden="true" />
      </button>
      <AnimatePresence>{open && <motion.div className="collection-select-popover" key="menu"
        initial={{ opacity: 0, y: reduced ? 0 : -6 }} animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduced ? 0 : -4 }} transition={{ duration: reduced ? 0 : .16 }}>
        <div className="collection-select-caption">{label}<span>{options.length} options</span></div>
        <ul id={id + "-list"} role="listbox" aria-labelledby={id + "-label"}>
          {options.map((option, index) => <li key={option.value} id={id + "-option-" + index}
            ref={node => { optionRefs.current[index] = node; }} role="option" aria-selected={selected === index}
            className={active === index ? "is-highlighted" : ""}
            onPointerMove={() => setActive(index)}
            onMouseDown={event => event.preventDefault()}
            onClick={() => { choose(index); trigger.current?.focus(); }}>
            <span><strong>{option.label}</strong>{option.description && <small>{option.description}</small>}</span>
            {selected === index && <Check size={17} aria-hidden="true" />}
          </li>)}
        </ul>
      </motion.div>}</AnimatePresence>
    </div>
  );
}
