import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import ActionButton from "components/ActionButton";
import Border from "components/Border";
import Canvas from "components/Canvas";
import { useTheme } from "hooks/use-theme";
import { px } from "utils/udim2";

function Actions() {
	const theme = useTheme("home").profile;
	return (
		<Canvas position={px(193, 210)} size={px(85, 50)} clipsDescendants>
			<ActionButton
				action="freecam"
				hint="<font face='GothamBlack'>Set freecam</font>, use Q & E to move vertically"
				theme={theme}
				image="rbxassetid://8992253933"
				position={px(0, -8)}
				size={px(85, 58)}
				canDeactivate
				borderEnabled={false}
			/>
			<Canvas position={px(0, -8)} size={px(85, 58)}>
				{(theme.slider.outlined || theme.button.outlined) && (
					<Border color={theme.slider.foreground} radius={8} transparency={0.8} />
				)}
			</Canvas>
			<frame
				Size={px(83, 1)}
				Position={px(1, 0)}
				BackgroundColor3={theme.slider.foreground}
				BackgroundTransparency={0.8}
				BorderSizePixel={0}
			/>
		</Canvas>
	);
}

export default hooked(Actions);
