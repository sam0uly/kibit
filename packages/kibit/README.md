# kibit

**725 hackable 16×16 pixel dudes and interactive avatars for AI agents** across **37 worlds** — with **2d flat**, **3d shaded**, and **32×32 micro-Bayer dither** flavors, live cursor eye-tracking, agent states (`idle`, `thinking`, `speaking`, `happy`, `sleep`, `alert`), crisp hover/click animations, optional zero-dependency Web Audio sound feedback (`blip`, `pop`, `chime`, `coin`, `synth`), and pixel-level mouse events for **React**, **Vue 3**, **Svelte**, **Vanilla JS**, and **Elm**.

## Install

```bash
bun add kibit
```

## 37 worlds · 725 pixel dudes

- **01 · Ai agents (20)**: `BitBot`, `GhostCore`, `NekoAI`, `OctoMind`, `SparkOrb`, `OwlSage`, `SlimeMod`, `MechaUnit`, `SproutBot`, `DinoByte`, `BrainJar`, `RackBuddy`, `ClockBot`, `RadarBot`, `TVWalker`, `ChipGolem`, `CursorKin`, `NeuralJel`, `PromptBot`, `SynthOrb`
- **02 · Nature (24)**: `FrogHop`, `ShroomCap`, `BeeBuzz`, `FoxKit`, `PuffCloud`, `CactusPal`, `CrabSnap`, `AxoLotl`, `RedPanda`, `CapyChill`, `JellyGlow`, `PuffFish`, `Chameleo`, `PenguBit`, `HedgeHog`, `MothWing`, `FireFly`, `SlothNap`, `KoiFin`, `HermitCr`, `AcornKin`, `SunBloom`, `RavenBit`, `TardiBit`
- **03 · Objects (20)**: `BrewBot`, `Diskette`, `Cassette`, `CRTMon`, `BonsaiZen`, `ToastBit`, `LanternWisp`, `LavaLamp`, `GameCart`, `RotaryTel`, `PolaCam`, `DeskLamp`, `MetroTik`, `TeaPot`, `OriCrane`, `DuckDbg`, `EightBall`, `VinylLP`, `MatchBox`, `SnowGlobe`
- **04 · Arcade (20)**: `InvaderX`, `ChompBit`, `JoyStick`, `Blockoid`, `StarShip`, `CoinBox`, `PinBumper`, `PuckBot`, `TurboCar`, `ClawAlien`, `BossUFO`, `ArcToken`, `OneUpStar`, `LaneHop`, `LaserTur`, `HiTrophy`, `BonusChr`, `FlipPad`, `FuseBomb`, `BrawlBot`
- **05 · Retro rpg (20)**: `KnightBit`, `WizHat`, `MimicBox`, `SkullWiz`, `Dragonet`, `GolemCore`, `HeartBit`, `HPPotion`, `CrysGolem`, `PhxChick`, `SlimeKnt`, `GobTink`, `SpellBk`, `GargBit`, `ShrmKnt`, `ManaFae`, `RuneSwd`, `ForgeDwf`, `LichCat`, `MimicDr`
- **06 · Cosmos (16)**: `AstroKid`, `UFOBeam`, `SaturnPx`, `VoidEye`, `CometZip`, `MoonChz`, `MarsRvr`, `XenoPlt`, `WarpCub`, `StarOwl`, `SolFlr`, `NebJel`, `CryoPod`, `SatLink`, `StarWhl`, `PulsarX`
- **07 · Snacks (16)**: `RamenBwl`, `NigiriPx`, `BobaCup`, `TacoPal`, `Onigiri`, `DumpLing`, `ConePop`, `PizzaSlc`, `AvoPal`, `CroisPx`, `MochiTea`, `ChiliHot`, `DonutGlz`, `FlapJack`, `FortCook`, `BentoBox`
- **08 · Yokai (16)**: `DarumaGo`, `KitsuneM`, `KappaRiv`, `KodamaSp`, `TanukiLf`, `TenguMsk`, `ChochinY`, `OniMask`, `JackaLop`, `NessieLk`, `YetiSnow`, `GrifChk`, `AnubisPx`, `SphinxAI`, `ThundBrd`, `ClayHom`
- **09 · Synth (16)**: `ModSynth`, `BoomBox`, `Drum808`, `GitAmp`, `DeckSpin`, `HiFiCan`, `KaliMba`, `SqzBox`, `ChipBoy`, `KeysMon`, `VoxMic`, `SubWoof`, `TuneFrk`, `DiscoPx`, `BrassHn`, `EQPulse`
- **10 · Cyber (16)**: `KeyCap`, `ShellSh`, `GitTree`, `DockWhl`, `BugJar`, `CybDuck`, `KernErr`, `NetPkt`, `FireWll`, `USBKey`, `SoldIrn`, `OsciWv`, `QRCube`, `RegxSpd`, `RAMBar`, `BladeAI`
- **11 · Elements (16)**: `CampFir`, `RainDrp`, `SnowFlk`, `MiniVol`, `TwisTer`, `SunDial`, `CairnSt`, `AnemOne`, `AuroRa`, `GeoCrys`, `StormAn`, `GlacCub`, `ScarabD`, `AmmoNit`, `CoralSp`, `EclipSe`
- **12 · Deep sea (20)**: `AnglerPx`, `NarWhal`, `OrcaFin`, `SeaHors`, `MantaRy`, `HamShrk`, `ClownFs`, `SeaTurt`, `StarFsh`, `SeaUrch`, `LobSter`, `NautLus`, `BeluGa`, `VoltEel`, `SeaOttr`, `WalRus`, `PeliCan`, `LiteHse`, `SubPod`, `AnchOr`
- **13 · Bugs (20)**: `ManTis`, `RhinoBt`, `LadyBug`, `DragFly`, `CatePil`, `LunaMth`, `StagBtl`, `HopBug`, `FireAnt`, `PillBug`, `SnailGo`, `SpidBot`, `QueenBe`, `CicaDa`, `ScorpX`, `CentiPx`, `StickBg`, `MonArch`, `GlowJar`, `SilkWrm`
- **14 · Dinosaurs (20)**: `TriCera`, `StegoPx`, `BrontoX`, `PteroFl`, `AnkyloB`, `RapTor`, `SpinoFl`, `ParaHrn`, `SaberCt`, `MamMoth`, `DodoBrd`, `TriloBt`, `PleSio`, `ArchPx`, `DinoEgg`, `AmberPx`, `LavaRex`, `BoneFsl`, `ToteMpx`, `MeteOrx`
- **15 · Machines (20)**: `ShinkAn`, `VespaPx`, `MonsTrk`, `YelCab`, `BiPlane`, `AirBln`, `TugBoat`, `SailBt`, `HeliPx`, `FireEng`, `IceVan`, `Sk8Brd`, `ForkLft`, `CraneBt`, `TramCar`, `CableCr`, `HovBike`, `MechWlk`, `SkyBlmp`, `BathSub`
- **16 · Play & toys (20)**: `SoccEr`, `HoopPx`, `BowlPin`, `ChsKnt`, `ChsKng`, `DieD20`, `DomiNo`, `Rubik3`, `YoYo`, `SpinTop`, `BoxGlv`, `HelmSk8`, `CupGold`, `PingPd`, `BallCap`, `RollSk8`, `SkyKite`, `AirPpr`, `PlushBr`, `TamaEgg`
- **17 · Spooky (20)**: `PumpKin`, `VampKid`, `MumMyx`, `FrankBt`, `HexCat`, `BatFlap`, `CauldRn`, `CrysOrb`, `RipStn`, `WaxCnd`, `EyeFlt`, `BoneHnd`, `ImpWng`, `GhstTrn`, `MoonOwl`, `PlagDoc`, `BrewImp`, `WebSpin`, `GrimMin`, `BooPup`
- **18 · Alchemy (20)**: `ManaGem`, `HourGls`, `CompRs`, `SkelKey`, `HolyCup`, `MageStf`, `FlyRug`, `WishLmp`, `GenieSp`, `MirrOr`, `RuneTab`, `SunAmul`, `MoonCrs`, `GemCrwn`, `InkQuil`, `WaxSeal`, `AlchFlk`, `TarotPx`, `PrismEy`, `PortRng`
- **19 · Botanical (20)**: `MonsTer`, `FlyTrap`, `TuliPx`, `SakuRa`, `BamBoo`, `PineCn`, `ClovR4`, `LotuSp`, `LavEnd`, `FernPx`, `PitcHr`, `DandEl`, `AloeVr`, `SuccPt`, `MaplLf`, `TerrJr`, `MariMo`, `MeloVn`, `BerrYx`, `GourDs`
- **20 · Cafe & sweets (20)**: `CupCak`, `MacaRn`, `WaffLe`, `MatcHa`, `EsprSo`, `MilkBx`, `JuicBx`, `PopBar`, `GummBr`, `CottCn`, `PretZl`, `CinnRl`, `ChzCak`, `FlanPd`, `TaiYak`, `DanGo3`, `SodaCn`, `TeaBag`, `HonyPt`, `CndyCn`
- **21 · Studio desk (20)**: `FntPen`, `PntTub`, `PalEtt`, `SnipSc`, `TapeDs`, `PostIt`, `ClipPy`, `ShrpNr`, `ErasEr`, `SktcBk`, `BrshPx`, `RuleR1`, `ZoomGl`, `GlobDs`, `StmpPd`, `InkPot`, `FoldEr`, `StapLr`, `CalcPx`, `AlrmCk`
- **22 · Birds (20)**: `TouCan`, `FlaMng`, `PufFin`, `PeaCock`, `KiwIpx`, `HumBrd`, `ParRot`, `SwAnpx`, `DucKln`, `CroWpx`, `RobInx`, `KingFs`, `CockTl`, `MalLrd`, `OstrCh`, `StorkX`, `WoodPk`, `BlueJy`, `ChiCkx`, `EaglEx`
- **23 · Sky & time (20)**: `SunRay`, `CresMn`, `RainBw`, `BoltZk`, `HailSt`, `FogClo`, `WindSw`, `StarSh`, `ThermO`, `BaroMt`, `UmbrLa`, `KiteWn`, `VaneRk`, `DewDrp`, `FrostX`, `HeatWv`, `DustDv`, `CloudZ`, `SundWn`, `DawnGl`
- **24 · Mythic pets (20)**: `UniCrn`, `PegaSx`, `GryPhn`, `HydRa3`, `CeraBr`, `BasLsk`, `ChiMra`, `MermAd`, `FairYx`, `ElvBit`, `CenTaur`, `MinoTr`, `WyvErn`, `KrknJr`, `SirenX`, `DryAdx`, `GnomEx`, `TrollX`, `SylPhx`, `DrakPx`
- **25 · Retro tech (20)**: `WalkMn`, `PagerX`, `DigiPt`, `FlopPy`, `FaxMch`, `BeprPx`, `GameWd`, `CrtTv9`, `Modem5`, `CdrOmx`, `MinDsk`, `CamCrd`, `BoomTp`, `RadIo8`, `TypWrt`, `WatchD`, `LaserD`, `PadNes`, `VhsTap`, `ZipDrv`
- **26 · Cozy home (20)**: `PilLow`, `MugHot`, `YarnBl`, `CndlJr`, `RugWov`, `LampFl`, `BookSt`, `ArmChr`, `ClockW`, `SlipPr`, `KettLe`, `OvenMn`, `PottEd`, `SoaPbr`, `RubDck`, `BroomX`, `KeyRng`, `MailBx`, `DoorBl`, `LanTrn`
- **37 · Charm (1)**: `Motchi`

## Quick usage

### React
```tsx
import { TouCan } from 'kibit/react';

<TouCan size={64} state="happy" flavor="dither" eyeTrack hoverEffect="wiggle" clickEffect="confetti" sound="pop" />
```

### Vue 3
```vue
<script setup lang="ts">
import { UniCrn } from 'kibit/vue';
</script>
<template>
  <UniCrn :size="64" state="thinking" flavor="dither" eye-track hover-effect="float" click-effect="spark" sound="chime" />
</template>
```

### Svelte
```svelte
<script>
  import { WalkMn } from 'kibit/svelte';
</script>
<WalkMn size={64} state="speaking" flavor="2d" eyeTrack hoverEffect="hop" clickEffect="spin" sound="coin" />
```

### Elm
Generate standalone `.elm` source modules via `kibit/elm` (`generateElmModule`), supporting both Tailwind classes and plain inline styles plus `flavor = Flat2D | Shaded3D | Dither` and `sound = NoSound | Blip | Pop | Chime | Coin | Synth`.
