export type BureauNavLink = {
  href: string;
  label: string;
};

/**
 * One player-facing name per place. Top nav, lobby rail, the mobile tab bar,
 * the "More" sheet and page breadcrumbs all read their labels from here so a
 * destination never goes by two names.
 */
export const NAV_LABELS = {
  lobby: "Lobby",
  heroes: "Mechas",
  chat: "Town Hall",
} as const;

export const lobbyLink: BureauNavLink = { href: "/lobby", label: NAV_LABELS.lobby };

export const topNavLinks: BureauNavLink[] = [
  { href: "/house", label: "House" },
  { href: "/gym", label: "Gym" },
  { href: "/primaris", label: "Primaris" },
  { href: "/battle", label: "Battle" },
  { href: "/heroes", label: NAV_LABELS.heroes },
  { href: "/station", label: "Station" },
  { href: "/boards", label: "Boards" },
  { href: "/chat", label: NAV_LABELS.chat },
  { href: "/updates", label: "Updates" },
];

export const sideRailLinks: BureauNavLink[] = [
  { href: "/house", label: "House" },
  { href: "/inventory", label: "Inventory" },
  { href: "/bank", label: "Bank" },
  { href: "/gym", label: "Gym" },
  { href: "/primaris", label: "Primaris" },
  { href: "/battle", label: "Battle" },
  { href: "/heroes", label: NAV_LABELS.heroes },
  { href: "/station", label: "Station" },
  { href: "/station/armory", label: "Armory" },
  { href: "/station/bazaar", label: "Bazaar" },
  { href: "/station/academy", label: "The Academy" },
  { href: "/station/hydroponics", label: "Hydroponics Bay" },
  { href: "/station/syndicate-row", label: "Syndicate Row" },
  { href: "/station/underbelly", label: "Underbelly" },
  { href: "/station/docking-bay", label: "Docking Bay" },
  { href: "/station/fabrication", label: "Fabrication" },
  { href: "/station/outer-ring", label: "Outer Ring" },
  { href: "/boards", label: "Boards" },
  { href: "/quickposts", label: "QuickPosts" },
  { href: "/chat", label: NAV_LABELS.chat },
  { href: "/account", label: "My Account" },
  { href: "/settings", label: "Settings" },
  { href: "/updates", label: "Updates" },
];

export type MobileTabIcon = "lobby" | "gym" | "battle" | "station";

export type MobileTabLink = BureauNavLink & { icon: MobileTabIcon };

/** Primary destinations pinned to the mobile bottom tab bar (< lg). */
export const mobileTabLinks: MobileTabLink[] = [
  { ...lobbyLink, icon: "lobby" },
  { href: "/gym", label: "Gym", icon: "gym" },
  { href: "/battle", label: "Battle", icon: "battle" },
  { href: "/station", label: "Station", icon: "station" },
];

/** Everything else, listed in the mobile "More" sheet. */
export const mobileMoreLinks: BureauNavLink[] = [...topNavLinks, ...sideRailLinks].filter(
  (link, index, all) =>
    all.findIndex((other) => other.href === link.href) === index &&
    !mobileTabLinks.some((tab) => tab.href === link.href),
);

/** True when `pathname` is `href` or a page nested under it. */
export function isActivePath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
