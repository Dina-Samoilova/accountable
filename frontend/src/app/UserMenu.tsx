import * as Menu from "@radix-ui/react-dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { Check, UserRound } from "lucide-react";
import { signOut } from "../api/auth";
import { get } from "../api/client";
import { keys } from "../api/keys";
import type { Me } from "../api/types";
import { type ThemeChoice, chooseTheme, useThemeChoice } from "../lib/theme";
import styles from "./UserMenu.module.css";

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function UserMenu() {
  const theme = useThemeChoice();
  // The menu works without this too, so nobody is kept from signing out when it doesn't load
  const { data: me } = useQuery({ queryKey: keys.me, queryFn: () => get<Me>("/me") });

  return (
    <Menu.Root>
      <Menu.Trigger
        className={styles.initials}
        aria-label={me ? `Account menu for ${me.name}` : "Account menu"}
      >
        {me ? me.initials : <UserRound size={16} aria-hidden />}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={styles.content} align="end" sideOffset={6}>
          {me && (
            <Menu.Label className={styles.person}>
              <span className={styles.name}>{me.name}</span>
              <span className="muted">{me.email}</span>
            </Menu.Label>
          )}
          <Menu.Label className={`${styles.heading} muted`}>Theme</Menu.Label>
          <Menu.RadioGroup
            aria-label="Theme"
            value={theme}
            onValueChange={(value) => chooseTheme(value as ThemeChoice)}
          >
            {THEMES.map(({ value, label }) => (
              <Menu.RadioItem key={value} value={value} className={styles.item}>
                {label}
                <Menu.ItemIndicator>
                  <Check size={16} aria-hidden />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Item className={`${styles.item} ${styles.last}`} onSelect={() => void signOut()}>
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
