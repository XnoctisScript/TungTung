import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import Acrylic from "components/Acrylic";
import Border from "components/Border";
import Canvas from "components/Canvas";
import Fill from "components/Fill";
import Glow, { GlowRadius } from "components/Glow";
import { useAppSelector } from "hooks/common/rodux-hooks";
import { useSpring } from "hooks/common/use-spring";
import { useCurrentPage } from "hooks/use-current-page";
import { useTheme } from "hooks/use-theme";
import { DashboardPage, PAGE_TO_INDEX } from "store/models/dashboard.model";
import { getColorInSequence, hex } from "utils/color3";
import { px, scale } from "utils/udim2";
import NavbarTab from "./NavbarTab";

const TAB_COUNT = 5;
const TAB_WIDTH = 80;
const NAVBAR_SIZE = px(TAB_COUNT * TAB_WIDTH, 56);
const WAVE_WIDTH = 140;
const WAVE_PEAK = 18;
const WAVE_SLICE_WIDTH = 2;
const WAVE_SLICES: Array<{ x: number; h: number }> = [];

for (let x = 0; x < WAVE_WIDTH; x += WAVE_SLICE_WIDTH) {
	const t = (x + WAVE_SLICE_WIDTH * 0.5 - WAVE_WIDTH * 0.5) / (WAVE_WIDTH * 0.5);
	const c = math.cos(t * math.pi * 0.5);
	const h = math.round(WAVE_PEAK * c * c);
	if (h > 0) {
		WAVE_SLICES.push({ x, h });
	}
}

const WAVE_PNG_B64 =
	"iVBORw0KGgoAAAANSUhEUgAAAjAAAABICAYAAADoH8/qAAAERElEQVR42u3d623iQBhG4ZRACZRACS6BEijBJdABJbgEl+ASXAIlUMJsIs3sziYkIuDb2M+RjlbaH7shAfvNdxm/hRDeSDJ6CCFU0fr9786Z3R2v4Xmu3/yb+f9ZZ1/Pwc+HZNI3gdyOKQikcNDGwNCH8ujj195mrye9Pj9rUoAhWWAF5Rhv6E28yd/C9rjF197E78VRBYcUYEguK6i82srZGtesVSXYkAIMyRFbP3VWUcE4pIpNrRVFCjAkf19ZOYUQLoXOpqyNPv4sTio1pABD8v/qShqovckLRczWtNnQsPcwKcCQmwosWkHraj0JNKQAQwosEGhICjDk1DMsdWwzACG+F2ozNKQAQy7JXVzFbawy48EV7ia+Z3Y+P6QAQ07pXpUFA1dn9j5XpABDjtUauqiyYOTqzEWriRRgyFdNrSHrzZhjXTu1mnwWSQGGFFogzJACDLmOIdyTg+RQUJhp43vWEDAFGFKlBVCZIQUYUmgBhBlSgCFf2h4SWrDFMGObiQIMWeA5LVaegX+r2c6ZoQBDLngY9+NAsN49C7hLHz8jhn8pwJAL8OREXODXpE0m1xAKMKS5FsC8DCnAkF/nWmpzLcCo8zKey0QBhhxw9VmLCJi+xWQlmwIM+eQWkRYRMH+LyRYTBRjygSP9bREBy6T3CAMKMKSBXKDkqozBXwowVG0BoCpDCjBcspVqC7DqqkzlOkcBhms7Idf6M7ANrk78pQDDNVRbAGwXVRkKMFRtAaAqQwowtEkEYGpsMFGAoU0iAEVjg4kCDFVbAKjKUIAhVVsAqMpQgKFqCwCoylCAoWoLAFUZCjCkJ0ADKKAq48nYFGD414/fbDrXRgAF0cVrl2u4AEPVFgBQlaEAw+XOtqi2AFhzVcasjABDm0QAUGRVxgaTAEObRABQLDaYBBiqtgCAqgwFGHoCNADMgSdjCzCc2WMIoXUtAoCnaeO11D1FgOFE68+qLQAwbFXGOrYAQwO5AFAsBn8FGA7QImpcSwBgNhotJgGGj28ROSEXAJZFOvHXFpMAw09zLbaIAKAM0haTeRkBxlwLAKBIzMsIMJsKLVafAWB9tMKMACO0AACEGQowM4SWoyP9AWDz3LJNJmFGgFFpAQCozAgwvglCCwBAmBFgNrHybHsIADAUvdVsAWasE3E9fwgAMAXpuUxOABZgnqqypNaQIVwAwFzcslaT6owA82OVRWsIALBUetUZAaZ6//McQuh8HgAAhdLFe1klwAgsAAAINALMrAfJCSwAAIFmpQfpreFFHOL6WWOGBQCAb+njvbKO904BZuJW0CkOMamuAADwepXmEu+tlQAzzCpzmltpVVYAAJi0UtNm8zR7AebrrEqqqAgqAACUE2xSxWa3xgBziC8uDdSmoVqtHwAA1kWXDQ2nweFqzFmbR1s5nz1nXrIvXAUFAAB8V8HpsrmbPEvcyxo/tq7+AIkBOQDfstMKAAAAAElFTkSuQmCC";

const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeBase64(input: string): string {
	const lookup = new Map<string, number>();
	for (let i = 1; i <= B64_ALPHABET.size(); i++) {
		lookup.set(B64_ALPHABET.sub(i, i), i - 1);
	}
	const out: string[] = [];
	let acc = 0;
	let bits = 0;
	for (let i = 1; i <= input.size(); i++) {
		const ch = input.sub(i, i);
		if (ch === "=") {
			break;
		}
		const val = lookup.get(ch);
		if (val !== undefined) {
			acc = acc * 64 + val;
			bits += 6;
			if (bits >= 8) {
				bits -= 8;
				const byte = math.floor(acc / 2 ** bits) % 256;
				acc = acc % 2 ** bits;
				out.push(string.char(byte));
			}
		}
	}
	return out.join("");
}

let cachedWaveAsset: string | undefined;
function getWaveAsset(): string | undefined {
	if (cachedWaveAsset !== undefined) {
		return cachedWaveAsset;
	}
	const customAssetFn = getcustomasset ?? getsynasset;
	if (!customAssetFn || !writefile) {
		return undefined;
	}
	const [ok, asset] = pcall(() => {
		if (isfolder && makefolder && !isfolder("_orca")) {
			makefolder("_orca");
		}
		const path = "_orca/wave_v2.png";
		if (!isfile || !isfile(path)) {
			writefile(path, decodeBase64(WAVE_PNG_B64));
		}
		return customAssetFn(path);
	});
	if (ok && typeIs(asset, "string") && asset !== "") {
		cachedWaveAsset = asset;
		return asset;
	}
	return undefined;
}

const WAVE_ASSET = getWaveAsset();

function Navbar() {
	const theme = useTheme("navbar");
	const page = useCurrentPage();
	const isOpen = useAppSelector((state) => state.dashboard.isOpen);

	const alpha = useSpring(PAGE_TO_INDEX[page] / TAB_COUNT, { frequency: 3.9, dampingRatio: 0.76 });
	const musicAccentAlpha = useSpring(page === DashboardPage.Music ? 1 : 0, { frequency: 4.5, dampingRatio: 0.8 });

	return (
		<frame
			Size={NAVBAR_SIZE}
			Position={useSpring(isOpen ? new UDim2(0.5, 0, 1, 0) : new UDim2(0.5, 0, 1, 48 + 56 + 20), {})}
			AnchorPoint={new Vector2(0.5, 1)}
			BackgroundTransparency={1}
		>
			{/* Shadows */}
			<Glow
				radius={GlowRadius.Size146}
				size={new UDim2(1, 80, 0, 146)}
				position={px(-40, -20)}
				color={theme.dropshadow}
				gradient={theme.dropshadowGradient}
				transparency={theme.transparency}
			/>
			<Underglow
				transparency={theme.glowTransparency}
				position={alpha.map((a) => a + 0.5 / TAB_COUNT)}
				sequenceColor={alpha.map((a) => getColorInSequence(theme.accentGradient.color, a + 0.5 / TAB_COUNT))}
			/>

			{/* Smooth anti-aliased bell-curve wave above center Music tab */}
			<frame
				Size={px(WAVE_WIDTH, WAVE_PEAK)}
				Position={new UDim2(0.5, 0, 0, -WAVE_PEAK)}
				AnchorPoint={new Vector2(0.5, 0)}
				BackgroundTransparency={1}
			>
				{WAVE_ASSET !== undefined ? (
					<imagelabel
						Image={WAVE_ASSET}
						ImageColor3={theme.background}
						ImageTransparency={theme.transparency}
						ScaleType="Stretch"
						Size={scale(1, 1)}
						BackgroundTransparency={1}
					/>
				) : (
					WAVE_SLICES.map((slice) => (
						<frame
							Key={`wave-${slice.x}`}
							Size={px(WAVE_SLICE_WIDTH, slice.h)}
							Position={px(slice.x, WAVE_PEAK - slice.h)}
							BackgroundColor3={theme.background}
							BackgroundTransparency={theme.transparency}
							BorderSizePixel={0}
						/>
					))
				)}
			</frame>

			{/* Body */}
			<Fill
				color={theme.background}
				gradient={theme.backgroundGradient}
				radius={8}
				transparency={theme.transparency}
			/>

			{/* Accent (hidden behind center Music circle when Music is active) */}
			<Canvas
				size={px(TAB_WIDTH, 56)}
				position={alpha.map((a) => scale(math.round(a * 960) / 960, 0))}
				clipsDescendants
			>
				<frame
					Size={NAVBAR_SIZE}
					Position={alpha.map((a) => scale(-TAB_COUNT * (math.round(a * 960) / 960), 0))}
					BackgroundColor3={hex("#FFFFFF")}
					BackgroundTransparency={musicAccentAlpha}
					BorderSizePixel={0}
				>
					<uigradient
						Color={theme.accentGradient.color}
						Transparency={theme.accentGradient.transparency}
						Rotation={theme.accentGradient.rotation}
					/>
					<uicorner CornerRadius={new UDim(0, 8)} />
				</frame>
			</Canvas>

			{/* Overlapping border (cut out across the center wave so no line crosses the bump) */}
			{theme.outlined && (
				<>
					<Canvas Key="border-left" position={px(0, 0)} size={px(130, 56)} clipsDescendants>
						<Canvas size={NAVBAR_SIZE}>
							<Border color={theme.foreground} radius={8} transparency={0.8} />
						</Canvas>
					</Canvas>
					<Canvas Key="border-right" position={px(270, 0)} size={px(130, 56)} clipsDescendants>
						<Canvas position={px(-270, 0)} size={NAVBAR_SIZE}>
							<Border color={theme.foreground} radius={8} transparency={0.8} />
						</Canvas>
					</Canvas>
					<Canvas Key="border-bottom" position={px(130, 54)} size={px(140, 2)} clipsDescendants>
						<Canvas position={px(-130, -54)} size={NAVBAR_SIZE}>
							<Border color={theme.foreground} radius={8} transparency={0.8} />
						</Canvas>
					</Canvas>
				</>
			)}

			{/* Tabs */}
			<NavbarTab page={DashboardPage.Home} />
			<NavbarTab page={DashboardPage.Apps} />
			<NavbarTab page={DashboardPage.Music} />
			<NavbarTab page={DashboardPage.Scripts} />
			<NavbarTab page={DashboardPage.Options} />

			{/* Effects */}
			{theme.acrylic && <Acrylic />}
		</frame>
	);
}

export default hooked(Navbar);

function Underglow(props: {
	sequenceColor: Roact.Binding<Color3>;
	position: Roact.Binding<number>;
	transparency: number;
}) {
	return (
		<imagelabel
			Image="rbxassetid://8992238178"
			ImageColor3={props.sequenceColor}
			ImageTransparency={props.transparency}
			Size={px(148, 104)}
			Position={props.position.map((a) => new UDim2(a, 0, 0, -18))}
			AnchorPoint={new Vector2(0.5, 0)}
			BackgroundTransparency={1}
		/>
	);
}
