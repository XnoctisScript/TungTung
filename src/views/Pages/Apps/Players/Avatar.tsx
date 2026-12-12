import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import { Players } from "@rbxts/services";
import Canvas from "components/Canvas";
import { useAppSelector } from "hooks/common/rodux-hooks";
import { useTheme } from "hooks/use-theme";
import { px } from "utils/udim2";

function Avatar() {
	const theme = useTheme("apps").players;
	const playerSelected = useAppSelector((state) =>
		state.dashboard.apps.playerSelected !== undefined
			? (Players.FindFirstChild(state.dashboard.apps.playerSelected) as Player | undefined)
			: undefined,
	);

	return (
		<Canvas anchor={new Vector2(0.5, 0)} size={px(186, 186)} position={new UDim2(0.5, 0, 0, 24)}>
			<imagelabel
				Image={`https://www.roblox.com/headshot-thumbnail/image?userId=${
					playerSelected ? playerSelected.UserId : Players.LocalPlayer.UserId
				}&width=150&height=150&format=png`}
				Size={px(150, 150)}
				Position={px(18, 18)}
				BackgroundColor3={theme.avatar.background}
				BackgroundTransparency={theme.avatar.transparency}
			>
				<uicorner CornerRadius={new UDim(1, 0)} />
			</imagelabel>
		</Canvas>
	);
}

export default hooked(Avatar);
