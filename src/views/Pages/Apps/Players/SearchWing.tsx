import Roact from "@rbxts/roact";
import { hooked, useState } from "@rbxts/roact-hooked";
import Canvas from "components/Canvas";
import Glow, { GlowRadius } from "components/Glow";
import { useSpring } from "hooks/common/use-spring";
import { useTheme } from "hooks/use-theme";
import { px } from "utils/udim2";

interface Props {
	query: string;
	onQueryChange: (query: string) => void;
}

const WING_PNG_B64 =
	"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";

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

let cachedWingAsset: string | undefined;
function getWingAsset(): string | undefined {
	if (cachedWingAsset !== undefined) {
		return cachedWingAsset;
	}
	const customAssetFn = getcustomasset ?? getsynasset;
	if (!customAssetFn || !writefile) {
		return undefined;
	}
	const [ok, asset] = pcall(() => {
		if (isfolder && makefolder && !isfolder("_orca")) {
			makefolder("_orca");
		}
		const path = "_orca/wing_v1.png";
		if (!isfile || !isfile(path)) {
			writefile(path, decodeBase64(WING_PNG_B64));
		}
		return customAssetFn(path);
	});
	if (ok && typeIs(asset, "string") && asset !== "") {
		cachedWingAsset = asset;
		return asset;
	}
	return undefined;
}

const WING_ASSET = getWingAsset();

function SearchWing({ query, onQueryChange }: Props) {
	const theme = useTheme("apps").players;
	const accent = theme.highlight.teleport;
	const [focused, setFocused] = useState(false);

	return (
		<Canvas
			anchor={new Vector2(0, 0.5)}
			size={px(176, 68)}
			position={new UDim2(1, -2, 0.5, 24)}
			zIndex={2}
		>
			{/* Soft glow under the protruding wing */}
			<Glow
				radius={GlowRadius.Size70}
				size={new UDim2(1, 20, 0, 72)}
				position={px(0, -2)}
				color={focused ? accent : theme.dropshadow}
				transparency={useSpring(focused ? 0.55 : theme.dropshadowTransparency, {})}
			/>

			{/* Curved 4x anti-aliased wing body */}
			{WING_ASSET !== undefined ? (
				<imagelabel
					Image={WING_ASSET}
					ImageColor3={theme.background}
					ImageTransparency={theme.transparency}
					ScaleType="Stretch"
					Size={new UDim2(1, 0, 1, 0)}
					BackgroundTransparency={1}
					ZIndex={2}
				/>
			) : (
				<frame
					Size={px(176, 40)}
					Position={new UDim2(0, 0, 0.5, 0)}
					AnchorPoint={new Vector2(0, 0.5)}
					BackgroundColor3={theme.background}
					BackgroundTransparency={theme.transparency}
					BorderSizePixel={0}
					ZIndex={2}
				>
					<uicorner CornerRadius={new UDim(0, 20)} />
				</frame>
			)}

			{/* Seamless left weld over the Players card border */}
			<frame
				Size={px(4, 62)}
				Position={new UDim2(0, 0, 0.5, 0)}
				AnchorPoint={new Vector2(0, 0.5)}
				BackgroundColor3={theme.background}
				BackgroundTransparency={theme.transparency}
				BorderSizePixel={0}
				ZIndex={3}
			>
				<uigradient
					Transparency={
						new NumberSequence([
							new NumberSequenceKeypoint(0, 1),
							new NumberSequenceKeypoint(0.2, 0),
							new NumberSequenceKeypoint(0.8, 0),
							new NumberSequenceKeypoint(1, 1),
						])
					}
					Rotation={90}
				/>
			</frame>

			{/* Subtle horizontal fade accent bar when focused */}
			<frame
				Size={px(140, 2)}
				Position={new UDim2(0, 14, 0.5, 13)}
				BackgroundColor3={accent}
				BackgroundTransparency={useSpring(focused || query !== "" ? 0.15 : 1, {})}
				BorderSizePixel={0}
				ZIndex={3}
			>
				<uigradient
					Transparency={
						new NumberSequence([
							new NumberSequenceKeypoint(0, 0.9),
							new NumberSequenceKeypoint(0.25, 0),
							new NumberSequenceKeypoint(0.85, 0),
							new NumberSequenceKeypoint(1, 1),
						])
					}
				/>
			</frame>

			{/* Clean search text input */}
			<textbox
				Text={query}
				PlaceholderText="search player..."
				PlaceholderColor3={theme.foreground}
				Font="Gotham"
				TextSize={14}
				TextColor3={theme.foreground}
				TextTransparency={useSpring(focused || query !== "" ? 0 : 0.3, {})}
				TextXAlignment="Left"
				ClearTextOnFocus={false}
				ClipsDescendants
				Size={px(142, 32)}
				Position={new UDim2(0, 16, 0.5, 0)}
				AnchorPoint={new Vector2(0, 0.5)}
				BackgroundTransparency={1}
				ZIndex={4}
				Change={{
					Text: (rbx) => onQueryChange(rbx.Text),
				}}
				Event={{
					Focused: () => setFocused(true),
					FocusLost: () => setFocused(false),
				}}
			/>
		</Canvas>
	);
}

export default hooked(SearchWing);
