"use client";

import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { anchorName, placeFallback, positionedStyle, wireTrigger } from "../popover/anchor";
import styles from "./Menu.module.css";

const ITEM = ':is([role="menuitem"], [role="menuitemradio"]):not([aria-disabled="true"])';
const GAP = 4;

type Box = { left: number; top: number; right: number; bottom: number };

/** The menu's corner that touches its trigger, so it grows out of the trigger wherever it lands. */
const originFor = (trigger: DOMRect, menu: Box) =>
  `${Math.abs(menu.left - trigger.left) <= Math.abs(menu.right - trigger.right) ? "left" : "right"} ${menu.top >= trigger.top ? "top" : "bottom"}`;

const MenuContext = createContext<{ close: () => void } | null>(null);

export interface MenuProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** A single button, such as a Keystone `Button`. It can come from a server component. */
  trigger: ReactNode;
  /** `MenuItem` and `MenuSeparator` elements. */
  children: ReactNode;
  /** Which edge of the trigger the menu lines up with. */
  align?: "start" | "end";
}

/**
 * An actions menu on the native `popover` attribute: the browser gives it the top layer,
 * light dismiss and Escape, and the trigger's `popovertarget` makes it a real toggle.
 * This component adds the menu keyboard model: arrows, Home/End, typeahead, and focus that
 * returns to the trigger.
 */
export function Menu({ trigger, children, align = "start", className, style, ...rest }: MenuProps) {
  const id = useId();
  const menuId = `${id}-menu`;
  const anchor = anchorName(id);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef<"first" | "last">("first");
  const [open, setOpen] = useState(false);
  // The last open menu's size, to predict where it lands before it is laid out.
  const size = useRef({ width: 200, height: 200 });

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>(ITEM) ?? []);
  const triggerElement = () => wrapRef.current?.firstElementChild as HTMLElement | null | undefined;

  useEffect(() => {
    const trigger = triggerElement();
    if (!trigger) return;
    if (!trigger.id) trigger.id = `${id}-trigger`;
    menuRef.current?.setAttribute("aria-labelledby", trigger.id);
    return wireTrigger(wrapRef.current, anchor, {
      popovertarget: menuId,
      "aria-haspopup": "menu",
      "aria-controls": menuId,
    });
  }, [anchor, id, menuId]);

  useEffect(() => {
    triggerElement()?.setAttribute("aria-expanded", String(open));
  }, [open]);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    // Before it shows, the menu has no box yet, so its growth corner is predicted from the trigger,
    // the last size and the same flips its CSS makes; `onToggle` corrects it from the real box.
    const onBeforeToggle = (event: Event) => {
      const trigger = triggerElement();
      if ((event as ToggleEvent).newState !== "open" || !trigger) return;
      const t = trigger.getBoundingClientRect();
      const { width, height } = size.current;
      const fromLeft = (align === "start") === (getComputedStyle(trigger).direction !== "rtl");
      let left = fromLeft ? t.left : t.right - width;
      if (left < 0 || left + width > window.innerWidth) left = fromLeft ? t.right - width : t.left;
      const below = t.bottom + GAP + height <= window.innerHeight || t.top - GAP - height < 0;
      const top = below ? t.bottom + GAP : t.top - GAP - height;
      menu.style.transformOrigin = originFor(t, { left, top, right: left + width, bottom: top + height });
    };
    const onToggle = (event: Event) => {
      const isOpen = (event as ToggleEvent).newState === "open";
      setOpen(isOpen);
      const trigger = triggerElement();
      if (isOpen) {
        if (trigger) {
          placeFallback(trigger, menu, "bottom", align, GAP);
          const box = menu.getBoundingClientRect();
          size.current = { width: box.width, height: box.height };
          menu.style.transformOrigin = originFor(trigger.getBoundingClientRect(), box);
        }
        const list = items();
        (focusOnOpen.current === "last" ? list.at(-1) : list[0])?.focus();
        focusOnOpen.current = "first";
      }
    };
    menu.addEventListener("beforetoggle", onBeforeToggle);
    menu.addEventListener("toggle", onToggle);
    return () => {
      menu.removeEventListener("beforetoggle", onBeforeToggle);
      menu.removeEventListener("toggle", onToggle);
    };
  }, [align]);

  /**
   * Closes from the keyboard or an item choice, then returns focus to the trigger explicitly:
   * the browser's own restore picks whatever had focus before, which in Safari is often <main>
   * or <body>, since clicking a button there doesn't focus it. A light-dismiss click elsewhere
   * doesn't come through here, so it never pulls focus back from where the user clicked.
   */
  const close = () => {
    menuRef.current?.hidePopover();
    triggerElement()?.focus();
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    focusOnOpen.current = event.key === "ArrowUp" ? "last" : "first";
    if (open) items()[focusOnOpen.current === "last" ? items().length - 1 : 0]?.focus();
    else menuRef.current?.showPopover();
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = items();
    const current = list.indexOf(document.activeElement as HTMLElement);
    const focusAt = (index: number) => list[(index + list.length) % list.length]?.focus();

    switch (event.key) {
      case "ArrowDown":
        focusAt(current + 1);
        break;
      case "ArrowUp":
        focusAt(current - 1);
        break;
      case "Home":
        focusAt(0);
        break;
      case "End":
        focusAt(list.length - 1);
        break;
      case "Escape":
      case "Tab":
        close();
        break;
      default: {
        // Typeahead: jump to the next item that starts with the typed character.
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
        const key = event.key.toLowerCase();
        const order = [...list.slice(current + 1), ...list.slice(0, current + 1)];
        order.find((item) => item.textContent?.trim().toLowerCase().startsWith(key))?.focus();
      }
    }
    event.preventDefault();
  };

  return (
    <MenuContext.Provider value={{ close }}>
      {/* display: contents, so the trigger lays out as if unwrapped; its keys still bubble here. */}
      <span ref={wrapRef} className={styles.trigger} onKeyDown={onTriggerKeyDown}>
        {trigger}
      </span>
      <div
        ref={menuRef}
        id={menuId}
        popover="auto"
        role="menu"
        // Focusable itself, so moving the pointer off an item can clear the highlight.
        tabIndex={-1}
        className={[styles.menu, styles[align], className].filter(Boolean).join(" ")}
        style={{ ...positionedStyle(anchor), ...style }}
        onKeyDown={onMenuKeyDown}
        {...rest}
      >
        {children}
      </div>
    </MenuContext.Provider>
  );
}

export interface MenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Icon before the label. */
  iconStart?: ReactNode;
  /** Display-only hint, such as "Ctrl D". Wire the actual shortcut yourself. */
  shortcut?: string;
  /** Danger for destructive actions. */
  tone?: "default" | "danger";
  /**
   * Makes the item one of a set of options (`menuitemradio`), checked or not, with a check on the
   * checked one. Use it when the menu holds a value, such as a sort order.
   */
  checked?: boolean;
}

const Check = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** A menu action. The menu closes after `onClick` unless the handler calls `preventDefault()`. */
export const MenuItem = forwardRef<HTMLButtonElement, MenuItemProps>(function MenuItem(
  { iconStart, shortcut, tone = "default", checked, disabled, className, children, onClick, onPointerMove, onPointerLeave, ...rest },
  ref,
) {
  const menu = useContext(MenuContext);
  return (
    <button
      ref={ref}
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={checked}
      tabIndex={-1}
      // aria-disabled keeps the item announced in place; the arrow keys skip it.
      aria-disabled={disabled || undefined}
      className={[styles.item, tone === "danger" && styles.danger, className].filter(Boolean).join(" ")}
      // The pointer moves focus, so hover and keyboard share one highlight instead of two.
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!disabled && document.activeElement !== event.currentTarget) event.currentTarget.focus({ preventScroll: true });
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        const menu = event.currentTarget.closest<HTMLElement>('[role="menu"]');
        if (document.activeElement === event.currentTarget) menu?.focus({ preventScroll: true });
      }}
      onClick={(event) => {
        if (disabled) return;
        onClick?.(event);
        if (!event.defaultPrevented) menu?.close();
      }}
      {...rest}
    >
      {iconStart && (
        <span className={styles.icon} aria-hidden="true">
          {iconStart}
        </span>
      )}
      <span className={styles.label}>{children}</span>
      {shortcut && <span className={styles.shortcut}>{shortcut}</span>}
      {checked !== undefined && (
        <span className={styles.check} data-checked={checked || undefined} aria-hidden="true">
          <Check />
        </span>
      )}
    </button>
  );
});

export function MenuSeparator(props: HTMLAttributes<HTMLDivElement>) {
  return <div role="separator" className={styles.separator} {...props} />;
}
