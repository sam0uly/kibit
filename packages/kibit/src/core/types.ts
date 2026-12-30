export type PixelLayer = 'primary' | 'shade' | 'highlight' | 'accent' | 'screen' | 'eye' | 'mouth' | 'spark' | 'custom';
export type PixelChar = '.' | 'P' | 'S' | 'H' | 'A' | 'B' | 'E' | 'M';
export type PixelFlavor = '3d' | '2d' | 'dither';
export type AgentCategory = 'agents' | 'nature' | 'objects' | 'arcade' | 'rpg' | 'cosmos' | 'food' | 'yokai' | 'music' | 'cyber' | 'elements' | 'ocean' | 'bugs' | 'dinosaurs' | 'vehicles' | 'sports' | 'spooky' | 'magic' | 'plants' | 'sweet' | 'stationery' | 'birds' | 'weather' | 'fantasy' | 'retro' | 'cozy' | 'mammals' | 'street' | 'science' | 'pirates' | 'crafts' | 'desert' | 'dojo' | 'carnival' | 'arctic' | 'cinema' | 'charm';
export interface CategoryMeta {
    id: AgentCategory;
    code: string;
    label: string;
    subtitle: string;
}
export const AGENT_CATEGORIES: readonly CategoryMeta[] = [
    { id: 'agents', code: '01', label: 'Ai agents', subtitle: 'Bots & autonomous cores' },
    { id: 'nature', code: '02', label: 'Nature', subtitle: 'Fauna, flora & critters' },
    { id: 'objects', code: '03', label: 'Objects', subtitle: 'Everyday artifacts alive' },
    { id: 'arcade', code: '04', label: 'Arcade', subtitle: 'Coin-op & cabinet legends' },
    { id: 'rpg', code: '05', label: 'Retro rpg', subtitle: 'Dungeon & fantasy kin' },
    { id: 'cosmos', code: '06', label: 'Cosmos', subtitle: 'Orbital & deep space' },
    { id: 'food', code: '07', label: 'Snacks', subtitle: 'Street food & savory bites' },
    { id: 'yokai', code: '08', label: 'Yokai', subtitle: 'Myth & folklore spirits' },
    { id: 'music', code: '09', label: 'Synth', subtitle: 'Audio, lo-fi & chiptune' },
    { id: 'cyber', code: '10', label: 'Cyber', subtitle: 'Dev, kernel & hacker lore' },
    { id: 'elements', code: '11', label: 'Elements', subtitle: 'Weather & micro-worlds' },
    { id: 'ocean', code: '12', label: 'Deep sea', subtitle: 'Reef & marine life' },
    { id: 'bugs', code: '13', label: 'Bugs', subtitle: 'Insects & tiny crawlers' },
    { id: 'dinosaurs', code: '14', label: 'Dinosaurs', subtitle: 'Prehistoric & fossils' },
    { id: 'vehicles', code: '15', label: 'Machines', subtitle: 'Tiny rides & vessels' },
    { id: 'sports', code: '16', label: 'Play & toys', subtitle: 'Board, sport & tabletop' },
    { id: 'spooky', code: '17', label: 'Spooky', subtitle: 'Cute midnight creeps' },
    { id: 'magic', code: '18', label: 'Alchemy', subtitle: 'Relics, runes & charms' },
    { id: 'plants', code: '19', label: 'Botanical', subtitle: 'Terrarium & foliage' },
    { id: 'sweet', code: '20', label: 'Cafe & sweets', subtitle: 'Pastries, drinks & treats' },
    { id: 'stationery', code: '21', label: 'Studio desk', subtitle: 'Art, paper & tools' },
    { id: 'birds', code: '22', label: 'Birds', subtitle: 'Feathered sky spirits' },
    { id: 'weather', code: '23', label: 'Sky & time', subtitle: 'Clouds, suns & forecast' },
    { id: 'fantasy', code: '24', label: 'Mythic pets', subtitle: 'Fabled companions' },
    { id: 'retro', code: '25', label: 'Retro tech', subtitle: 'Pocket gadgets & media' },
    { id: 'cozy', code: '26', label: 'Cozy home', subtitle: 'Warm household buddies' },
    { id: 'mammals', code: '27', label: 'Wild beasts', subtitle: 'Savanna, forest & tundra kin' },
    { id: 'street', code: '28', label: 'Night street', subtitle: 'Neon signs & city corners' },
    { id: 'science', code: '29', label: 'Lab & atoms', subtitle: 'Optics, flasks & physics' },
    { id: 'pirates', code: '30', label: 'High seas', subtitle: 'Treasure, ships & compasses' },
    { id: 'crafts', code: '31', label: 'Makers & tools', subtitle: 'Workshop, craft & studio gear' },
    { id: 'desert', code: '32', label: 'Desert & dunes', subtitle: 'Sandstone, oasis & relics' },
    { id: 'dojo', code: '33', label: 'Dojo & zen', subtitle: 'Shogun steel, fans & shrines' },
    { id: 'carnival', code: '34', label: 'Circus & fair', subtitle: 'Midway tents, rides & prizes' },
    { id: 'arctic', code: '35', label: 'Frost & tundra', subtitle: 'Glaciers, huskies & snow lodges' },
    { id: 'cinema', code: '36', label: 'Film & stage', subtitle: '35mm reels, marquees & spotlight' },
    { id: 'charm', code: '37', label: 'Charm', subtitle: 'Sweet companions & pixel affection' }
] as const;
export type AgentId = string;
export type AgentState = 'idle' | 'thinking' | 'speaking' | 'happy' | 'sleep' | 'alert';
export type HoverEffect = 'none' | 'hop' | 'float' | 'wiggle' | 'pulse' | 'wave' | 'peek' | 'shiver' | 'bounce' | 'glitch' | 'scatter' | 'ripple';
export type ClickEffect = 'none' | 'jump' | 'wink' | 'confetti' | 'spin' | 'squash' | 'nod' | 'spark' | 'blush' | 'burst' | 'scramble';
export type SoundEffect = 'none' | 'blip' | 'pop' | 'chime' | 'coin' | 'synth';
export interface AgentPalette {
    primary: string;
    accent: string;
    eye: string;
    screen: string;
    shade?: string;
    highlight?: string;
    mouth?: string;
}
export interface ResolvedPalette {
    primary: string;
    shade: string;
    highlight: string;
    accent: string;
    screen: string;
    eye: string;
    mouth: string;
}
export interface RawAgentIcon {
    id: string;
    name: string;
    componentName: string;
    category: AgentCategory;
    role: string;
    tagline: string;
    grid: readonly string[];
    eyeBgChar: 'B' | 'P' | 'A';
    defaultColors: AgentPalette;
    defaultHover: HoverEffect;
    defaultClick: ClickEffect;
    defaultSound?: SoundEffect;
}
export interface AgentIconData extends RawAgentIcon {
    index: string;
}
export interface PixelEvent {
    x: number;
    y: number;
    layer: PixelLayer;
    color: string;
    agentId: AgentId;
}
export interface PixelOverrideMap {
    [coord: string]: string | null;
}
export interface RenderedPixel {
    key: string;
    x: number;
    y: number;
    drawX: number;
    drawY: number;
    size: number;
    width?: number;
    height?: number;
    radius: number;
    fill: string;
    opacity: number;
    layer: PixelLayer;
}
export interface AgentRenderOptions {
    size?: number;
    state?: AgentState;
    colors?: Partial<AgentPalette>;
    flavor?: PixelFlavor;
    flat?: boolean;
    pixelRadius?: number;
    pixelGap?: number;
    eyeTrack?: boolean;
    hoverEffect?: HoverEffect;
    clickEffect?: ClickEffect;
    speed?: number;
    pixelOverrides?: PixelOverrideMap;
    eyeOffset?: {
        x: number;
        y: number;
    };
    hovered?: boolean;
    clickProgress?: number;
    time?: number;
}
export interface AgentComponentProps {
    size?: number;
    state?: AgentState;
    colors?: Partial<AgentPalette>;
    flavor?: PixelFlavor;
    flat?: boolean;
    pixelRadius?: number;
    pixelGap?: number;
    eyeTrack?: boolean;
    hoverEffect?: HoverEffect;
    clickEffect?: ClickEffect;
    sound?: SoundEffect;
    speed?: number;
    interactive?: boolean;
    pixelOverrides?: PixelOverrideMap;
    className?: string;
    title?: string;
    onPixelClick?: (pixel: PixelEvent) => void;
    onPixelEnter?: (pixel: PixelEvent) => void;
    onPixelLeave?: (pixel: PixelEvent) => void;
    onAgentClick?: () => void;
}
