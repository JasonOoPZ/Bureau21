import type { ComponentType } from "react";
import type { Pal, Scene } from "./types";
import { StationScene } from "./scenes/station";
import { ArmoryScene } from "./scenes/armory";
import { BazaarScene } from "./scenes/bazaar";
import { AcademyScene } from "./scenes/academy";
import { DockingBayScene } from "./scenes/docking-bay";
import { SyndicateRowScene } from "./scenes/syndicate-row";
import { UnderbellyScene } from "./scenes/underbelly";
import { OuterRingScene } from "./scenes/outer-ring";
import { HydroponicsScene } from "./scenes/hydroponics";
import { FabricationScene } from "./scenes/fabrication";
import { CasinoScene } from "./scenes/casino";
import { TrainingGroundsScene } from "./scenes/training-grounds";
import { FishingHutScene } from "./scenes/fishing-hut";
import { FightPitScene } from "./scenes/fight-pit";
import { LoungeScene } from "./scenes/lounge";
import { ExplorationBayScene } from "./scenes/exploration-bay";
import { InfoBrokerScene } from "./scenes/info-broker";
import { SmugglersDenScene } from "./scenes/smugglers-den";
import { MiningRigScene } from "./scenes/mining-rig";
import { OutpostScene } from "./scenes/outpost";
import { RefineryScene } from "./scenes/refinery";
import { SalvageYardScene } from "./scenes/salvage-yard";
import { PawnShopScene } from "./scenes/pawn-shop";
import { TattooParlorScene } from "./scenes/tattoo-parlor";
import { UniversityScene } from "./scenes/university";
import { BankScene } from "./scenes/bank";
import { BattleScene } from "./scenes/battle";
import { GymScene } from "./scenes/gym";
import { HeroesScene } from "./scenes/heroes";
import { HouseScene } from "./scenes/house";
import { InventoryScene } from "./scenes/inventory";
import { LobbyScene } from "./scenes/lobby";
import { ChatScene } from "./scenes/chat";
import { BoardsScene } from "./scenes/boards";
import { PrimarisScene } from "./scenes/primaris";

/* ── Scene-specific centre art ─────────────────────────── */
const SCENES: Record<Scene, ComponentType<{ p: Pal }>> = {
  station: StationScene,
  armory: ArmoryScene,
  bazaar: BazaarScene,
  academy: AcademyScene,
  "docking-bay": DockingBayScene,
  "syndicate-row": SyndicateRowScene,
  underbelly: UnderbellyScene,
  "outer-ring": OuterRingScene,
  hydroponics: HydroponicsScene,
  fabrication: FabricationScene,
  casino: CasinoScene,
  "training-grounds": TrainingGroundsScene,
  "fishing-hut": FishingHutScene,
  "fight-pit": FightPitScene,
  lounge: LoungeScene,
  "exploration-bay": ExplorationBayScene,
  "info-broker": InfoBrokerScene,
  "smugglers-den": SmugglersDenScene,
  "mining-rig": MiningRigScene,
  outpost: OutpostScene,
  refinery: RefineryScene,
  "salvage-yard": SalvageYardScene,
  "pawn-shop": PawnShopScene,
  "tattoo-parlor": TattooParlorScene,
  university: UniversityScene,
  bank: BankScene,
  battle: BattleScene,
  gym: GymScene,
  heroes: HeroesScene,
  house: HouseScene,
  inventory: InventoryScene,
  lobby: LobbyScene,
  chat: ChatScene,
  boards: BoardsScene,
  primaris: PrimarisScene,
};

export function SceneDetails({ scene, p }: { scene: Scene; p: Pal }) {
  const Details = SCENES[scene];
  return Details ? <Details p={p} /> : null;
}
