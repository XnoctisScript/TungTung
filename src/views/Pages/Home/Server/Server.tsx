import Roact from "@rbxts/roact";
import { hooked } from "@rbxts/roact-hooked";
import { Players } from "@rbxts/services";
import Canvas from "components/Canvas";
import Card from "components/Card";
import { IS_DEV } from "constants";
import { useTheme } from "hooks/use-theme";
import { DashboardPage } from "store/models/dashboard.model";
import { useMoltoIcon } from "utils/molto-icon";
import { px } from "utils/udim2";
import ServerAction from "views/Pages/Home/Server/ServerAction";
import StatusLabel from "./StatusLabel";

function Server() {
	const theme = useTheme("home").server;
	const switchIcon = useMoltoIcon("arrow-swap-24-filled", "rbxassetid://8992259774", "fluent");
	const rejoinIcon = useMoltoIcon("arrow-sync-24-filled", "rbxassetid://8992259894", "fluent");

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
			<Canvas position={new UDim2(1, -52 - 24, 0, 29)} size={px(52, 82)}>
				<Canvas position={px(0, 0)} size={px(52, 41)} clipsDescendants>
					<ServerAction
						action="switchServer"
						hint="<font face='GothamBlack'>Switch</font> to a different server"
						icon={switchIcon.image}
						imageRectOffset={switchIcon.rectOffset}
						imageRectSize={switchIcon.rectSize}
						size={px(52, 49)}
						position={px(0, 0)}
						borderEnabled={false}
						iconPosition={new UDim2(0.5, 0, 0, 21)}
						iconSize={px(22, 22)}
					/>
				</Canvas>
				<Canvas position={px(0, 41)} size={px(52, 41)} clipsDescendants>
					<ServerAction
						action="rejoinServer"
						hint="<font face='GothamBlack'>Rejoin</font> this server"
						icon={rejoinIcon.image}
						imageRectOffset={rejoinIcon.rectOffset}
						imageRectSize={rejoinIcon.rectSize}
						size={px(52, 49)}
						position={px(0, -8)}
						borderEnabled={false}
						iconPosition={new UDim2(0.5, 0, 0, 28)}
						iconSize={px(22, 22)}
					/>
				</Canvas>
			</Canvas>
		</Card>
	);
}

export default hooked(Server);
