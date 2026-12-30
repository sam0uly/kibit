import type { AgentCategory, AgentIconData, AgentId, RawAgentIcon } from './types.js';
import { AGENTS_PACK } from './packs/agents.js';
import { NATURE_PACK } from './packs/nature.js';
import { OBJECTS_PACK } from './packs/objects.js';
import { ARCADE_PACK } from './packs/arcade.js';
import { RPG_PACK } from './packs/rpg.js';
import { COSMOS_PACK } from './packs/cosmos.js';
import { FOOD_PACK } from './packs/food.js';
import { YOKAI_PACK } from './packs/yokai.js';
import { MUSIC_PACK } from './packs/music.js';
import { CYBER_PACK } from './packs/cyber.js';
import { ELEMENTS_PACK } from './packs/elements.js';
import { OCEAN_PACK } from './packs/ocean.js';
import { BUGS_PACK } from './packs/bugs.js';
import { DINOSAURS_PACK } from './packs/dinosaurs.js';
import { VEHICLES_PACK } from './packs/vehicles.js';
import { SPORTS_PACK } from './packs/sports.js';
import { SPOOKY_PACK } from './packs/spooky.js';
import { MAGIC_PACK } from './packs/magic.js';
import { PLANTS_PACK } from './packs/plants.js';
import { SWEET_PACK } from './packs/sweet.js';
import { STATIONERY_PACK } from './packs/stationery.js';
import { BIRDS_PACK } from './packs/birds.js';
import { WEATHER_PACK } from './packs/weather.js';
import { FANTASY_PACK } from './packs/fantasy.js';
import { RETRO_PACK } from './packs/retro.js';
import { COZY_PACK } from './packs/cozy.js';
import { MAMMALS_PACK } from './packs/mammals.js';
import { STREET_PACK } from './packs/street.js';
import { SCIENCE_PACK } from './packs/science.js';
import { PIRATES_PACK } from './packs/pirates.js';
import { CRAFTS_PACK } from './packs/crafts.js';
import { DESERT_PACK } from './packs/desert.js';
import { DOJO_PACK } from './packs/dojo.js';
import { CARNIVAL_PACK } from './packs/carnival.js';
import { ARCTIC_PACK } from './packs/arctic.js';
import { CINEMA_PACK } from './packs/cinema.js';
import { CHARM_PACK } from './packs/charm.js';
const ALL_RAW_ICONS: readonly RawAgentIcon[] = [
    ...AGENTS_PACK,
    ...NATURE_PACK,
    ...OBJECTS_PACK,
    ...ARCADE_PACK,
    ...RPG_PACK,
    ...COSMOS_PACK,
    ...FOOD_PACK,
    ...YOKAI_PACK,
    ...MUSIC_PACK,
    ...CYBER_PACK,
    ...ELEMENTS_PACK,
    ...OCEAN_PACK,
    ...BUGS_PACK,
    ...DINOSAURS_PACK,
    ...VEHICLES_PACK,
    ...SPORTS_PACK,
    ...SPOOKY_PACK,
    ...MAGIC_PACK,
    ...PLANTS_PACK,
    ...SWEET_PACK,
    ...STATIONERY_PACK,
    ...BIRDS_PACK,
    ...WEATHER_PACK,
    ...FANTASY_PACK,
    ...RETRO_PACK,
    ...COZY_PACK,
    ...MAMMALS_PACK,
    ...STREET_PACK,
    ...SCIENCE_PACK,
    ...PIRATES_PACK,
    ...CRAFTS_PACK,
    ...DESERT_PACK,
    ...DOJO_PACK,
    ...CARNIVAL_PACK,
    ...ARCTIC_PACK,
    ...CINEMA_PACK,
    ...CHARM_PACK
];
export const AGENT_ICONS: readonly AgentIconData[] = ALL_RAW_ICONS.map((item, idx) => ({
    ...item,
    index: String(idx + 1).padStart(3, '0')
}));
export const AGENT_ICON_MAP: Record<string, AgentIconData> = AGENT_ICONS.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
}, {} as Record<string, AgentIconData>);
export function getAgentIcon(id: AgentId): AgentIconData {
    const found = AGENT_ICON_MAP[id];
    if (!found) {
        throw new Error(`Unknown kibit icon "${id}". Total registered: ${AGENT_ICONS.length}`);
    }
    return found;
}
export function getIconsByCategory(category: AgentCategory): AgentIconData[] {
    return AGENT_ICONS.filter((icon) => icon.category === category);
}
