import Roact from "@rbxts/roact";
import { hooked, useMemo, useState } from "@rbxts/roact-hooked";
import { Players } from "@rbxts/services";
import Border from "components/Border";
import BrightButton from "components/BrightButton";
import Canvas from "components/Canvas";
import Card from "components/Card";
import Fill from "components/Fill";
import { useAppDispatch } from "hooks/common/rodux-hooks";
import { useScale } from "hooks/use-scale";
import { useTheme } from "hooks/use-theme";
import { playerSelected, setDashboardPage } from "store/actions/dashboard.action";
import { DashboardPage } from "store/models/dashboard.model";
import { px, scale } from "utils/udim2";

interface SearchEntry {
	id: string;
	title: string;
	subtitle: string;
	onActivate: () => void;
}

const ENTRY_HEIGHT = 46;
const ENTRY_PADDING = 8;

function Search() {
	const scaleFactor = useScale();
	const theme = useTheme("home").profile;
	const dispatch = useAppDispatch();
	const [query, setQuery] = useState("");

	const results = useMemo(() => {
		const entries: SearchEntry[] = [
			{
				id: "page-home",
				title: "Home",
				subtitle: "Profile, Server, Friend Activity",
				onActivate: () => dispatch(setDashboardPage(DashboardPage.Home)),
			},
			{
				id: "page-apps",
				title: "Apps & Players",
				subtitle: "Teleport, Hide, Kill, Spectate",
				onActivate: () => dispatch(setDashboardPage(DashboardPage.Apps)),
			},
			{
				id: "page-scripts",
				title: "Scripts",
				subtitle: "Community script hub",
				onActivate: () => dispatch(setDashboardPage(DashboardPage.Scripts)),
			},
			{
				id: "page-music",
				title: "Music Player",
				subtitle: "Play Roblox audio IDs",
				onActivate: () => dispatch(setDashboardPage(DashboardPage.Music)),
			},
			{
				id: "page-options",
				title: "Options & Themes",
				subtitle: "Themes, Shortcuts, Acrylic blur",
				onActivate: () => dispatch(setDashboardPage(DashboardPage.Options)),
			},
		];

		for (const player of Players.GetPlayers()) {
			entries.push({
				id: `player-${player.UserId}`,
				title: player.DisplayName,
				subtitle: `Player @${player.Name}`,
				onActivate: () => {
					dispatch(playerSelected(player));
					dispatch(setDashboardPage(DashboardPage.Apps));
				},
			});
		}

		const trimmed = query.lower().gsub("^%s*(.-)%s*$", "%1")[0];
		if (trimmed === "") {
			return entries;
		}
		return entries.filter(
			(entry) => entry.title.lower().find(trimmed, 1, true)[0] !== undefined || entry.subtitle.lower().find(trimmed, 1, true)[0] !== undefined,
		);
	}, [query]);

	return (
		<Canvas position={scale(0, 1)} anchor={new Vector2(0, 1)}>
			<uiscale Scale={scaleFactor} />
			<Card index={0} page={DashboardPage.Search} theme={theme} size={px(360, 420)} position={new UDim2(0, 0, 1, 0)}>
				<Canvas padding={{ top: 24, left: 24, right: 24, bottom: 24 }}>
					<textlabel
						Text="Search"
						Font="GothamBlack"
						TextSize={20}
						TextColor3={theme.foreground}
						TextXAlignment="Left"
						TextYAlignment="Top"
						Size={px(200, 24)}
						BackgroundTransparency={1}
					/>

					{/* Search box */}
					<Canvas position={px(0, 44)} size={new UDim2(1, 0, 0, 42)}>
						<Fill color={theme.button.background} transparency={theme.button.backgroundTransparency} radius={8} />
						{theme.button.outlined && <Border color={theme.button.foreground} radius={8} transparency={0.8} />}
						<textbox
							Text={query}
							PlaceholderText="Search pages or players..."
							PlaceholderColor3={theme.foreground}
							Font="GothamBold"
							TextSize={14}
							TextColor3={theme.foreground}
							TextXAlignment="Left"
							ClearTextOnFocus={false}
							Size={new UDim2(1, -24, 1, 0)}
							Position={px(12, 0)}
							BackgroundTransparency={1}
							Change={{
								Text: (rbx) => setQuery(rbx.Text),
							}}
						/>
					</Canvas>

					{/* Results */}
					<scrollingframe
						Position={px(0, 100)}
						Size={new UDim2(1, 0, 1, -100)}
						CanvasSize={px(0, results.size() * (ENTRY_HEIGHT + ENTRY_PADDING))}
						BackgroundTransparency={1}
						BorderSizePixel={0}
						ScrollBarThickness={0}
						ScrollBarImageTransparency={1}
					>
						{results.map((entry, index) => (
							<BrightButton
								Key={entry.id}
								onActivate={entry.onActivate}
								size={new UDim2(1, 0, 0, ENTRY_HEIGHT)}
								position={px(0, index * (ENTRY_HEIGHT + ENTRY_PADDING))}
								radius={8}
								color={theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text={entry.title}
									Font="GothamBold"
									TextSize={14}
									TextColor3={theme.foreground}
									TextXAlignment="Left"
									TextTruncate="AtEnd"
									Position={px(12, 6)}
									Size={new UDim2(1, -24, 0, 18)}
									BackgroundTransparency={1}
								/>
								<textlabel
									Text={entry.subtitle}
									Font="Gotham"
									TextSize={12}
									TextColor3={theme.foreground}
									TextTransparency={0.45}
									TextXAlignment="Left"
									TextTruncate="AtEnd"
									Position={px(12, 24)}
									Size={new UDim2(1, -24, 0, 16)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
						))}
					</scrollingframe>
				</Canvas>
			</Card>
		</Canvas>
	);
}

export default hooked(Search);
