import Roact from "@rbxts/roact";
import { hooked, useEffect, useState } from "@rbxts/roact-hooked";
import Border from "components/Border";
import BrightSlider from "components/BrightSlider";
import Canvas from "components/Canvas";
import Card from "components/Card";
import Fill from "components/Fill";
import Glow, { GlowRadius } from "components/Glow";
import { useTheme } from "hooks/use-theme";
import { DashboardPage } from "store/models/dashboard.model";
import { useMoltoIcon } from "utils/molto-icon";
import {
	getMusicWidgetState,
	MusicWidgetState,
	setMusicVolumeFromWidget,
	subscribeMusicWidget,
} from "utils/music-sync";
import { px, scale } from "utils/udim2";

function MusicWidget() {
	const theme = useTheme("home").profile;
	const accent = theme.highlight.flight;
	const noteIcon = useMoltoIcon("music-note-2-24-filled", "rbxassetid://11461736010", "fluent");
	const [musicState, setMusicState] = useState<MusicWidgetState>(() => getMusicWidgetState());

	useEffect(() => {
		return subscribeMusicWidget((nextState) => {
			setMusicState(nextState);
		});
	}, []);

	return (
		<Card
			index={4}
			page={DashboardPage.Home}
			theme={theme}
			size={px(220, 268)}
			position={scale(1, 1)}
			anchor={new Vector2(1, 1)}
		>
			<Canvas padding={{ top: 20, left: 20, right: 20, bottom: 20 }}>
				{/* Album Cover */}
				<Canvas anchor={new Vector2(0.5, 0)} position={new UDim2(0.5, 0, 0, 0)} size={px(176, 176)}>
					{musicState.isPlaying && (
						<Glow
							radius={GlowRadius.Size146}
							size={new UDim2(1, 44, 1, 44)}
							position={px(-22, -18)}
							color={accent}
							transparency={0.5}
						/>
					)}
					<Fill
						color={theme.avatar.background}
						gradient={theme.avatar.gradient}
						transparency={0.65}
						radius={16}
					/>
					{musicState.coverAsset !== undefined ? (
						<imagelabel
							Image={musicState.coverAsset}
							ScaleType="Crop"
							Size={scale(1, 1)}
							BackgroundTransparency={1}
						>
							<uicorner CornerRadius={new UDim(0, 16)} />
						</imagelabel>
					) : (
						<imagelabel
							Image={noteIcon.image}
							ImageRectOffset={noteIcon.rectOffset}
							ImageRectSize={noteIcon.rectSize}
							ImageColor3={musicState.isPlaying ? accent : theme.foreground}
							ImageTransparency={musicState.isPlaying ? 0 : 0.4}
							Size={px(42, 42)}
							Position={scale(0.5, 0.5)}
							AnchorPoint={new Vector2(0.5, 0.5)}
							BackgroundTransparency={1}
						/>
					)}
					<Border color={theme.foreground} radius={16} transparency={0.82} />
				</Canvas>

				{/* Volume slider */}
				<BrightSlider
					min={0}
					max={100}
					initialValue={math.round(musicState.volume * 100)}
					size={new UDim2(1, 0, 0, 36)}
					position={new UDim2(0, 0, 1, -36)}
					radius={10}
					color={theme.slider.background}
					accentColor={accent}
					borderEnabled={theme.slider.outlined}
					borderColor={theme.slider.foreground}
					transparency={theme.slider.backgroundTransparency}
					indicatorTransparency={theme.slider.indicatorTransparency}
					onValueChanged={(val) => setMusicVolumeFromWidget(val / 100)}
				/>
			</Canvas>
		</Card>
	);
}

export default hooked(MusicWidget);
