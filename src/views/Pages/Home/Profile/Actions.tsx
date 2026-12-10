import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import ActionButton from "components/ActionButton";
import Canvas from "components/Canvas";
import { useTheme } from "hooks/use-theme";
import { px } from "utils/udim2";

function Actions() {
	const theme = useTheme("home").profile;
	return (
		<Canvas anchor={new Vector2(0.5, 0)} size={px(278, 49)} position={new UDim2(0.5, 0, 0, 231)}>
			<ActionButton
				action="freecam"
				hint="<font face='GothamBlack'>Set freecam</font>, use Q & E to move vertically"
				theme={theme}
				image="rbxassetid://8992253933"
				position={px(217, 0)}
				canDeactivate
				borderEnabled={false}
			/>
		</Canvas>
	);
}

export default hooked(Actions);
