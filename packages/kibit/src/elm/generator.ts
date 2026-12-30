import { computeAgentFrame, resolvePalette, type AgentIconData, type AgentPalette, type AgentState, type ClickEffect, type HoverEffect, type PixelFlavor, type PixelOverrideMap, type SoundEffect } from '../core/index.js';
export interface ElmGeneratorConfig {
    size: number;
    state: AgentState;
    colors: Partial<AgentPalette>;
    flavor?: PixelFlavor;
    flat?: boolean;
    pixelRadius: number;
    pixelGap: number;
    eyeTrack: boolean;
    hoverEffect: HoverEffect;
    clickEffect: ClickEffect;
    sound?: SoundEffect;
    speed: number;
    interactivePixels: boolean;
    tailwind: boolean;
    pixelOverrides?: PixelOverrideMap;
}
function toElmState(state: AgentState): string {
    switch (state) {
        case 'idle':
            return 'Idle';
        case 'thinking':
            return 'Thinking';
        case 'speaking':
            return 'Speaking';
        case 'happy':
            return 'Happy';
        case 'sleep':
            return 'Sleep';
        case 'alert':
            return 'Alert';
    }
}
function toElmFlavor(flavor: PixelFlavor): string {
    switch (flavor) {
        case '2d':
            return 'Flat2D';
        case '3d':
            return 'Shaded3D';
        case 'dither':
            return 'Dither';
    }
}
function toElmHover(effect: HoverEffect): string {
    switch (effect) {
        case 'none':
            return 'NoHover';
        case 'hop':
        case 'bounce':
            return 'Hop';
        case 'float':
        case 'ripple':
            return 'Float';
        case 'wiggle':
        case 'glitch':
            return 'Wiggle';
        case 'pulse':
            return 'Pulse';
        case 'wave':
        case 'scatter':
            return 'Wave';
        case 'peek':
            return 'Peek';
        case 'shiver':
            return 'Shiver';
    }
}
function toElmClick(effect: ClickEffect): string {
    switch (effect) {
        case 'none':
            return 'NoClick';
        case 'jump':
            return 'Jump';
        case 'wink':
            return 'Wink';
        case 'confetti':
        case 'burst':
            return 'Confetti';
        case 'spin':
            return 'Spin';
        case 'squash':
            return 'Squash';
        case 'nod':
            return 'Nod';
        case 'spark':
        case 'scramble':
            return 'Spark';
        case 'blush':
            return 'Blush';
    }
}
function toElmSound(sound: SoundEffect | undefined): string {
    switch (sound ?? 'none') {
        case 'none':
            return 'NoSound';
        case 'blip':
            return 'Blip';
        case 'pop':
            return 'Pop';
        case 'chime':
            return 'Chime';
        case 'coin':
            return 'Coin';
        case 'synth':
            return 'Synth';
    }
}
export function generateElmModule(icon: AgentIconData, config: ElmGeneratorConfig): string {
    const flavor: PixelFlavor = config.flavor ?? (config.flat ? '2d' : '3d');
    const palette = resolvePalette(icon.defaultColors, config.colors, false);
    const basePixels = computeAgentFrame(icon, {
        size: config.size,
        state: 'idle',
        colors: palette,
        flavor: '3d',
        pixelRadius: 0,
        pixelGap: 0,
        eyeTrack: false,
        pixelOverrides: config.pixelOverrides,
        time: 0
    });
    const pixelTuples = basePixels
        .map((p) => `    { x = ${p.x}, y = ${p.y}, layer = "${p.layer}" }`)
        .join('\n    , ');
    const hoverTwClass = config.hoverEffect === 'hop' || config.hoverEffect === 'bounce' || config.hoverEffect === 'peek'
        ? 'hover:-translate-y-1'
        : config.hoverEffect === 'wiggle' || config.hoverEffect === 'glitch'
            ? 'hover:-rotate-3'
            : config.hoverEffect === 'pulse' || config.hoverEffect === 'wave' || config.hoverEffect === 'float'
                ? 'hover:scale-105'
                : '';
    const hoverCssTransform = config.hoverEffect === 'hop' || config.hoverEffect === 'bounce' || config.hoverEffect === 'peek'
        ? '"translateY(-4px)"'
        : config.hoverEffect === 'wiggle' || config.hoverEffect === 'glitch'
            ? '"rotate(-4deg)"'
            : config.hoverEffect === 'pulse' || config.hoverEffect === 'wave' || config.hoverEffect === 'float'
                ? '"scale(1.05)"'
                : '"none"';
    const wrapperAttrs = config.tailwind
        ? `        [ HtmlAttr.class "${[
            'inline-flex items-center justify-center select-none transition-transform duration-150',
            hoverTwClass,
            config.clickEffect !== 'none' ? 'cursor-pointer active:scale-95' : ''
        ]
            .filter(Boolean)
            .join(' ')}"
        , HtmlEvents.onMouseEnter (toMsg MouseEntered)
        , HtmlEvents.onMouseLeave (toMsg MouseLeft)
        , HtmlEvents.onClick (toMsg AgentClicked)
        ]`
        : `        [ HtmlAttr.style "display" "inline-flex"
        , HtmlAttr.style "align-items" "center"
        , HtmlAttr.style "justify-content" "center"
        , HtmlAttr.style "user-select" "none"
        , HtmlAttr.style "line-height" "0"
        , HtmlAttr.style "transition" "transform 150ms steps(4)"
        , HtmlAttr.style "cursor" "${config.clickEffect !== 'none' || config.interactivePixels ? 'pointer' : 'default'}"
        , HtmlAttr.style "transform"
            (if model.hovered then
                ${hoverCssTransform}
             else
                "none"
            )
        , HtmlEvents.onMouseEnter (toMsg MouseEntered)
        , HtmlEvents.onMouseLeave (toMsg MouseLeft)
        , HtmlEvents.onClick (toMsg AgentClicked)
        ]`;
    const pixelEventsBlock = config.interactivePixels
        ? `
                ++ [ SvgEvents.onClick (toMsg (PixelClicked px.x px.y px.layer))
                   , SvgEvents.onMouseOver (toMsg (PixelHovered px.x px.y px.layer))
                   ]`
        : '';
    return `module Kibit.${icon.componentName} exposing
    ( Config
    , Model
    , Msg(..)
    , AgentState(..)
    , PixelFlavor(..)
    , HoverEffect(..)
    , ClickEffect(..)
    , SoundEffect(..)
    , Pixel
    , defaultConfig
    , init
    , update
    , view
    )

{-| Self-contained hackable kibit dude: ${icon.name} (${icon.role} · ${toElmFlavor(flavor)})
Requires: elm/html, elm/svg${config.tailwind ? ' + Tailwind CSS classes' : ' (no Tailwind required)'}
-}

import Html exposing (Html)
import Html.Attributes as HtmlAttr
import Html.Events as HtmlEvents
import Svg exposing (Svg)
import Svg.Attributes as SvgAttr
${config.interactivePixels ? 'import Svg.Events as SvgEvents\n' : ''}

type AgentState
    = Idle
    | Thinking
    | Speaking
    | Happy
    | Sleep
    | Alert

type PixelFlavor
    = Flat2D
    | Shaded3D
    | Dither

type HoverEffect
    = NoHover
    | Hop
    | Float
    | Wiggle
    | Pulse
    | Wave
    | Peek
    | Shiver

type ClickEffect
    = NoClick
    | Jump
    | Wink
    | Confetti
    | Spin
    | Squash
    | Nod
    | Spark
    | Blush

type SoundEffect
    = NoSound
    | Blip
    | Pop
    | Chime
    | Coin
    | Synth

type alias Pixel =
    { x : Int
    , y : Int
    , layer : String
    }

type alias Config =
    { size : Int
    , state : AgentState
    , flavor : PixelFlavor
    , primary : String
    , shade : String
    , highlight : String
    , accent : String
    , eye : String
    , screen : String
    , pixelGap : Float
    , eyeTrack : Bool
    , hoverEffect : HoverEffect
    , clickEffect : ClickEffect
    , sound : SoundEffect
    , speed : Float
    }

type alias Model =
    { hovered : Bool
    , burstTick : Int
    , eyeDx : Int
    , eyeDy : Int
    , lastPixel : Maybe Pixel
    }

type Msg
    = MouseEntered
    | MouseLeft
    | AgentClicked
    | LookAt Int Int
    | PixelClicked Int Int String
    | PixelHovered Int Int String

defaultConfig : Config
defaultConfig =
    { size = ${config.size}
    , state = ${toElmState(config.state)}
    , flavor = ${toElmFlavor(flavor)}
    , primary = "${palette.primary}"
    , shade = "${palette.shade}"
    , highlight = "${palette.highlight}"
    , accent = "${palette.accent}"
    , eye = "${palette.eye}"
    , screen = "${palette.screen}"
    , pixelGap = ${config.pixelGap}
    , eyeTrack = ${config.eyeTrack ? 'True' : 'False'}
    , hoverEffect = ${toElmHover(config.hoverEffect)}
    , clickEffect = ${toElmClick(config.clickEffect)}
    , sound = ${toElmSound(config.sound)}
    , speed = ${config.speed}
    }

init : Model
init =
    { hovered = False
    , burstTick = 0
    , eyeDx = 0
    , eyeDy = 0
    , lastPixel = Nothing
    }

update : Msg -> Model -> Model
update msg model =
    case msg of
        MouseEntered ->
            { model | hovered = True }

        MouseLeft ->
            { model | hovered = False, eyeDx = 0, eyeDy = 0 }

        AgentClicked ->
            { model | burstTick = model.burstTick + 1 }

        LookAt dx dy ->
            { model | eyeDx = clamp -1 1 dx, eyeDy = clamp -1 1 dy }

        PixelClicked x y layer ->
            { model | lastPixel = Just { x = x, y = y, layer = layer } }

        PixelHovered x y layer ->
            { model | lastPixel = Just { x = x, y = y, layer = layer } }

view : (Msg -> msg) -> Config -> Model -> Html msg
view toMsg config model =
    let
        cellSize =
            clamp 0.55 1.0 (1.0 - config.pixelGap)

        pad =
            (1.0 - cellSize) / 2.0

        half =
            cellSize * 0.5

        renderPixel px =
            let
                isEye =
                    px.layer == "eye"

                dx =
                    if isEye && config.eyeTrack then
                        toFloat model.eyeDx

                    else if model.hovered && config.hoverEffect == Pulse then
                        (toFloat px.x - 7.5) * 0.04

                    else
                        0.0

                dy =
                    if isEye && config.eyeTrack then
                        toFloat model.eyeDy

                    else if model.hovered && config.hoverEffect == Pulse then
                        (toFloat px.y - 7.5) * 0.04

                    else
                        0.0

                bx =
                    toFloat px.x + pad + dx

                by =
                    toFloat px.y + pad + dy

                fillHex =
                    colorForPixel config px

                baseRect =
                    Svg.rect
                        ([ SvgAttr.x (String.fromFloat bx)
                         , SvgAttr.y (String.fromFloat by)
                         , SvgAttr.width (String.fromFloat cellSize)
                         , SvgAttr.height (String.fromFloat cellSize)
                         , SvgAttr.fill fillHex
                         ]${pixelEventsBlock}
                        )
                        []

                microDots =
                    if config.flavor == Dither then
                        microDitherForPixel config px bx by half

                    else
                        []
            in
            baseRect :: microDots
    in
    Html.span
${wrapperAttrs}
        [ Svg.svg
            [ SvgAttr.viewBox "0 0 16 16"
            , SvgAttr.width (String.fromInt config.size)
            , SvgAttr.height (String.fromInt config.size)
            , SvgAttr.shapeRendering "crispEdges"
            ]
            (List.concatMap renderPixel pixels)
        ]

microDitherForPixel : Config -> Pixel -> Float -> Float -> Float -> List (Svg msg)
microDitherForPixel config px bx by half =
    let
        dot ox oy hex =
            Svg.rect
                [ SvgAttr.x (String.fromFloat (bx + ox))
                , SvgAttr.y (String.fromFloat (by + oy))
                , SvgAttr.width (String.fromFloat half)
                , SvgAttr.height (String.fromFloat half)
                , SvgAttr.fill hex
                ]
                []

        even =
            modBy 2 (px.x + px.y) == 0
    in
    case px.layer of
        "primary" ->
            if px.y >= 10 then
                [ dot (if even then 0 else half) half config.shade ]

            else if px.y <= 5 then
                [ dot (if even then 0 else half) 0 config.highlight ]

            else if even then
                [ dot half half config.shade ]

            else
                []

        "highlight" ->
            [ dot half half config.primary ]

        "shade" ->
            [ dot 0 0 config.primary ]

        _ ->
            []

colorForPixel : Config -> Pixel -> String
colorForPixel config px =
    case px.layer of
        "primary" ->
            config.primary

        "shade" ->
            if config.flavor == Flat2D then
                config.primary

            else
                config.shade

        "highlight" ->
            if config.flavor == Flat2D then
                config.primary

            else
                config.highlight

        "accent" ->
            config.accent

        "eye" ->
            if config.state == Alert then
                "#FF4D4F"

            else
                config.eye

        "screen" ->
            config.screen

        "mouth" ->
            config.accent

        "custom" ->
            config.accent

        _ ->
            config.primary

pixels : List Pixel
pixels =
    [ ${pixelTuples.trimStart()}
    ]
`;
}
