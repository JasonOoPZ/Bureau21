import { GAME_CONSTANTS } from "@/lib/constants";

/**
 * First-session checklist, derived only from existing pilot data.
 */
export interface FirstSessionInput {
  level: number;
  unspentPoints: number;
  lastOutpostClaim: Date | null;
  lastGymAt: Date | null;
  gymLogCount: number;
  completedMissionCount: number;
  battleLogCount: number;
  lastSimTrainAt: Date | null;
}

export interface FirstSessionStep {
  id: "outpost" | "gym" | "stats" | "contract" | "battle";
  label: string;
  hint: string;
  href: string;
  done: boolean;
}

/** Stat points come only from levelling up, so earned = points per level for each level gained. */
function hasSpentStatPoints(level: number, unspentPoints: number): boolean {
  const earned = Math.max(0, level - 1) * GAME_CONSTANTS.POINTS_PER_LEVEL;
  return earned > 0 && unspentPoints < earned;
}

export function firstSessionSteps(input: FirstSessionInput): FirstSessionStep[] {
  return [
    {
      id: "outpost",
      label: "Claim your outpost supplies",
      hint: "Free credits and XP every 24 hours.",
      href: "/primaris/outpost",
      done: input.lastOutpostClaim !== null,
    },
    {
      id: "gym",
      label: "Train once at the gym",
      hint: "Raise strength, speed or endurance.",
      href: "/gym",
      done: input.lastGymAt !== null || input.gymLogCount > 0,
    },
    {
      id: "stats",
      label: "Spend your stat points",
      hint: "Level up, then allocate points on your character sheet.",
      href: "/house",
      done: hasSpentStatPoints(input.level, input.unspentPoints),
    },
    {
      id: "contract",
      label: "Complete a contract",
      hint: "Check the Contracts tab below for today's dailies.",
      href: "/lobby",
      done: input.completedMissionCount > 0,
    },
    {
      id: "battle",
      label: "Fight a battle or run the simulator",
      hint: "Test your loadout before it counts.",
      href: "/battle/simulator",
      done: input.battleLogCount > 0 || input.lastSimTrainAt !== null,
    },
  ];
}
