import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import ActionButton from "components/ActionButton";
import Border from "components/Border";
import Canvas from "components/Canvas";
import { useTheme } from "hooks/use-theme";
import { useMoltoIcon } from "utils/molto-icon";
import { px } from "utils/udim2";

function Actions() {
	const theme = useTheme("home").profile;
	const freecamIcon = useMoltoIcon("scan-camera-24-filled", "rbxassetid://8992253933", "fluent");
	return (
		<Canvas position={px(193, 210)} size={px(85, 58)} clipsDescendants>
			<ActionButton
				action="freecam"
				hint="<font face='GothamBlack'>Set freecam</font>, use Q & E to move vertically"
				theme={theme}
				image={freecamIcon.image}
				imageRectOffset={freecamIcon.rectOffset}
				imageRectSize={freecamIcon.rectSize}
				iconSize={px(24, 24)}
				position={px(0, -4)}
				size={px(85, 62)}
				canDeactivate
				borderEnabled={false}
			/>
			<Canvas position={px(0, -8)} size={px(85, 66)}>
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
