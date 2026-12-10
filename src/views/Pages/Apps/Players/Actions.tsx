import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import ActionButton from "components/ActionButton";
import Canvas from "components/Canvas";
import Card from "components/Card";
import { useTheme } from "hooks/use-theme";
import { DashboardPage } from "store/models/dashboard.model";
import { useMoltoIcon } from "utils/molto-icon";
import { px, scale } from "utils/udim2";

function Actions() {
	const theme = useTheme("apps").players;
	const tpIcon = useMoltoIcon("location-24-filled", "rbxassetid://8992042585", "fluent");
	const hideIcon = useMoltoIcon("eye-off-24-filled", "rbxassetid://8992042653", "fluent");
	const espIcon = useMoltoIcon("scan-object-24-filled", "rbxassetid://10723346959", "fluent");
	const spectateIcon = useMoltoIcon("video-person-24-filled", "rbxassetid://8992042721", "fluent");
	return (
		<Card
			index={2}
			page={DashboardPage.Apps}
			theme={theme}
			size={px(326, 97)}
			position={scale(1, 1)}
			anchor={new Vector2(1, 1)}
		>
			<Canvas anchor={new Vector2(0.5, 0.5)} size={px(278, 49)} position={scale(0.5, 0.5)}>
			{/* Teleport to */}
			{/* Teleport */}
			<ActionButton
				action="teleport"
				hint="<font face='GothamBlack'>Teleport to</font> this player, tap again to cancel"
				theme={theme}
				image={tpIcon.image}
				imageRectOffset={tpIcon.rectOffset}
				imageRectSize={tpIcon.rectSize}
				iconSize={px(24, 24)}
				position={px(0, 0)}
				canDeactivate
			/>

			{/* Hide character */}
			<ActionButton
				action="hide"
				hint="<font face='GothamBlack'>Hide</font> this player's character; persists between players"
				theme={theme}
				image={hideIcon.image}
				imageRectOffset={hideIcon.rectOffset}
				imageRectSize={hideIcon.rectSize}
				iconSize={px(24, 24)}
				position={px(72, 0)}
				canDeactivate
			/>

			{/* ESP highlight */}
			<ActionButton
				action="kill"
				hint="<font face='GothamBlack'>ESP</font> highlight this player"
				theme={theme}
				image={espIcon.image}
				imageRectOffset={espIcon.rectOffset}
				imageRectSize={espIcon.rectSize}
				iconSize={px(24, 24)}
				position={px(145, 0)}
				canDeactivate
			/>

			{/* Spectate player */}
			<ActionButton
				action="spectate"
				hint="<font face='GothamBlack'>Spectate</font> this player"
				theme={theme}
				image={spectateIcon.image}
				imageRectOffset={spectateIcon.rectOffset}
				imageRectSize={spectateIcon.rectSize}
				iconSize={px(24, 24)}
				position={px(217, 0)}
				canDeactivate
			/>
			</Canvas>
		</Card>
	);
}

export default hooked(Actions);
