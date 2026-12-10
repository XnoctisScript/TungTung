import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import { Players } from "@rbxts/services";
import Border from "components/Border";
import Canvas from "components/Canvas";
import Card from "components/Card";
import { IS_DEV } from "constants";
import { useTheme } from "hooks/use-theme";
import { DashboardPage } from "store/models/dashboard.model";
import { px } from "utils/udim2";
import ServerAction from "views/Pages/Home/Server/ServerAction";
import StatusLabel from "./StatusLabel";

function Server() {
	const theme = useTheme("home").server;

	return (
		<Card
			index={2}
			page={DashboardPage.Home}
			theme={theme}
			size={px(326, 140)}
			position={new UDim2(0, 374, 1, -416 - 48)}
		>
			{/* Server status */}
			<StatusLabel
				index={0}
				offset={28}
				units="players"
				getValue={() => `${Players.GetPlayers().size()} / ${Players.MaxPlayers}`}
			/>
			<StatusLabel
				index={1}
				offset={62}
				units="elapsed"
				getValue={() => {
					const uptime = IS_DEV ? os.clock() : time();
					const days = math.floor(uptime / 86400);
					const hours = math.floor((uptime - days * 86400) / 3600);
					const minutes = math.floor((uptime - days * 86400 - hours * 3600) / 60);
					const seconds = math.floor(uptime - days * 86400 - hours * 3600 - minutes * 60);
					return days > 0
						? `${days} days`
						: hours > 0
						? `${hours} hours`
						: minutes > 0
						? `${minutes} minutes`
						: `${seconds} seconds`;
				}}
			/>
			<StatusLabel
				index={2}
				offset={96}
				units="ping"
				getValue={() => `${math.round(Players.LocalPlayer.GetNetworkPing() * 1000)} ms`}
			/>

			{/* Connected server actions */}
			<Canvas position={new UDim2(1, -66 - 24, 0, 20)} size={px(66, 100)}>
				<Canvas position={px(0, 0)} size={px(66, 50)} clipsDescendants>
					<ServerAction
						action="switchServer"
						hint="<font face='GothamBlack'>Switch</font> to a different server"
						icon="rbxassetid://8992259774"
						size={px(66, 58)}
						position={px(0, 0)}
						borderEnabled={false}
						iconPosition={new UDim2(0.5, 0, 0, 25)}
					/>
				</Canvas>
				<Canvas position={px(0, 50)} size={px(66, 50)} clipsDescendants>
					<ServerAction
						action="rejoinServer"
						hint="<font face='GothamBlack'>Rejoin</font> this server"
						icon="rbxassetid://8992259894"
						size={px(66, 58)}
						position={px(0, -8)}
						borderEnabled={false}
						iconPosition={new UDim2(0.5, 0, 0, 33)}
					/>
				</Canvas>
				<frame
					Size={px(64, 1)}
					Position={px(1, 50)}
					BackgroundColor3={theme.foreground}
					BackgroundTransparency={0.8}
					BorderSizePixel={0}
				/>
				{(theme.switchButton.outlined || theme.rejoinButton.outlined) && (
					<Border color={theme.foreground} radius={8} transparency={0.8} />
				)}
			</Canvas>
		</Card>
	);
}

export default hooked(Server);
