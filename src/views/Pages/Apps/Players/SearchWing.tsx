import Roact from "@rbxts/roact";
import { hooked, useState } from "@rbxts/roact-hooked";
import Canvas from "components/Canvas";
import Glow, { GlowRadius } from "components/Glow";
import { useSpring } from "hooks/common/use-spring";
import { useTheme } from "hooks/use-theme";
import { useMoltoIcon } from "utils/molto-icon";
import { px, scale } from "utils/udim2";

interface Props {
	query: string;
	onQueryChange: (query: string) => void;
}

function SearchWing({ query, onQueryChange }: Props) {
	const theme = useTheme("apps").players;
	const accent = theme.highlight.teleport;
	const searchIcon = useMoltoIcon("search-24-filled", "rbxassetid://10734943674", "fluent");
	const [focused, setFocused] = useState(false);
	const boxRef = Roact.createRef<TextBox>();

	return (
		<Canvas
			anchor={new Vector2(0, 0.5)}
			size={px(196, 52)}
			position={new UDim2(1, -2, 0.5, 24)}
		>
			{/* Soft glow under the protruding wing */}
			<Glow
				radius={GlowRadius.Size70}
				size={new UDim2(1, 36, 1, 36)}
				position={px(-12, -12)}
				color={focused ? accent : theme.dropshadow}
				transparency={useSpring(focused ? 0.55 : theme.dropshadowTransparency, {})}
			/>

			{/* Bridge bar welded flush to the middle-right of Players card */}
			<frame
				Size={px(164, 40)}
				Position={new UDim2(0, 0, 0.5, 0)}
				AnchorPoint={new Vector2(0, 0.5)}
				BackgroundColor3={theme.background}
				BackgroundTransparency={theme.transparency}
				BorderSizePixel={0}
			>
				<uicorner CornerRadius={new UDim(0, 12)} />
			</frame>

			{/* Square left-side weld patch so the bridge connects seamlessly with zero notch */}
			<frame
				Size={px(18, 40)}
				Position={new UDim2(0, 0, 0.5, 0)}
				AnchorPoint={new Vector2(0, 0.5)}
				BackgroundColor3={theme.background}
				BackgroundTransparency={theme.transparency}
				BorderSizePixel={0}
			/>

			{/* Stepped circular search pod jutting out on the far right */}
			<frame
				Size={px(48, 48)}
				Position={new UDim2(0, 146, 0.5, 0)}
				AnchorPoint={new Vector2(0, 0.5)}
				BackgroundColor3={theme.background}
				BackgroundTransparency={theme.transparency}
				BorderSizePixel={0}
				ZIndex={2}
			>
				<uicorner CornerRadius={new UDim(1, 0)} />
				<uistroke
					Color={useSpring(focused || query !== "" ? accent : theme.foreground, {})}
					Transparency={useSpring(focused || query !== "" ? 0.25 : 0.78, {})}
					Thickness={1}
				/>
			</frame>

			{/* Subtle inner accent ring/button inside the circular pod */}
			<textbutton
				Text=""
				AutoButtonColor={false}
				Size={px(36, 36)}
				Position={new UDim2(0, 152, 0.5, 0)}
				AnchorPoint={new Vector2(0, 0.5)}
				BackgroundColor3={useSpring(focused || query !== "" ? accent : theme.button.background, {})}
				BackgroundTransparency={useSpring(focused || query !== "" ? 0.15 : 0.35, {})}
				BorderSizePixel={0}
				ZIndex={3}
				Event={{
					Activated: () => {
						if (query !== "") {
							onQueryChange("");
							const box = boxRef.getValue();
							if (box) {
								box.Text = "";
							}
						} else {
							const box = boxRef.getValue();
							if (box) {
								box.CaptureFocus();
							}
						}
					},
				}}
			>
				<uicorner CornerRadius={new UDim(1, 0)} />
				<imagelabel
					Image={searchIcon.image}
					ImageRectOffset={searchIcon.rectOffset}
					ImageRectSize={searchIcon.rectSize}
					ImageColor3={theme.foreground}
					ImageTransparency={useSpring(focused || query !== "" ? 0 : 0.25, {})}
					Size={px(18, 18)}
					Position={scale(0.5, 0.5)}
					AnchorPoint={new Vector2(0.5, 0.5)}
					BackgroundTransparency={1}
					ZIndex={4}
				/>
			</textbutton>

			{/* Search text input inside the bridge */}
			<textbox
				Ref={boxRef}
				Text={query}
				PlaceholderText="Search..."
				PlaceholderColor3={theme.foreground}
				Font="GothamBold"
				TextSize={13}
				TextColor3={theme.foreground}
				TextXAlignment="Left"
				ClearTextOnFocus={false}
				ClipsDescendants
				Size={px(126, 32)}
				Position={new UDim2(0, 14, 0.5, 0)}
				AnchorPoint={new Vector2(0, 0.5)}
				BackgroundTransparency={1}
				ZIndex={3}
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
