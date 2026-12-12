import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import { Players } from "@rbxts/services";
import Canvas from "components/Canvas";
import { useAppSelector } from "hooks/common/rodux-hooks";
import { useTheme } from "hooks/use-theme";
import { px, scale } from "utils/udim2";

function Avatar() {
	const theme = useTheme("apps").players;
	const playerSelected = useAppSelector((state) =>
		state.dashboard.apps.playerSelected !== undefined
			? (Players.FindFirstChild(state.dashboard.apps.playerSelected) as Player | undefined)
			: undefined,
	);

	const userId = playerSelected ? playerSelected.UserId : Players.LocalPlayer.UserId;

	return (
		<Canvas size={new UDim2(1, 0, 0, 224)} position={px(0, 0)} clipsDescendants>
			{/* Rounded top corners matching the Card */}
			<frame Size={new UDim2(1, 0, 1, 16)} BackgroundTransparency={1} ClipsDescendants>
				<uicorner CornerRadius={new UDim(0, 16)} />
				<imagelabel
					Image={`rbxthumb://type=AvatarBust&id=${userId}&w=420&h=420`}
					ScaleType="Crop"
					Size={px(326, 240)}
					Position={new UDim2(0.5, 0, 0, 0)}
					AnchorPoint={new Vector2(0.5, 0)}
					ImageTransparency={playerSelected ? 0 : 0.65}
					BackgroundColor3={theme.avatar.background}
					BackgroundTransparency={theme.avatar.transparency}
				/>
			</frame>

			{/* Smooth bottom fade into card background */}
			<frame
				Size={new UDim2(1, 0, 0, 96)}
				Position={new UDim2(0, 0, 1, -96)}
				BackgroundColor3={theme.background}
				BorderSizePixel={0}
			>
				<uigradient
					Transparency={
						new NumberSequence([
							new NumberSequenceKeypoint(0, 1),
							new NumberSequenceKeypoint(0.55, 0.55),
							new NumberSequenceKeypoint(1, 0),
						])
					}
					Rotation={90}
				/>
			</frame>
		</Canvas>
	);
}

export default hooked(Avatar);
