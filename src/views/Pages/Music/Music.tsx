import Roact from "@rbxts/roact";
import { hooked, useEffect, useMutable, useState } from "@rbxts/roact-hooked";
import { SoundService } from "@rbxts/services";
import Border from "components/Border";
import BrightButton from "components/BrightButton";
import BrightSlider from "components/BrightSlider";
import Canvas from "components/Canvas";
import Card from "components/Card";
import Fill from "components/Fill";
import { useScale } from "hooks/use-scale";
import { useTheme } from "hooks/use-theme";
import { DashboardPage } from "store/models/dashboard.model";
import { px, scale } from "utils/udim2";

function Music() {
	const scaleFactor = useScale();
	const theme = useTheme("home").profile;
	const [soundId, setSoundId] = useState("1837879082");
	const [isPlaying, setIsPlaying] = useState(false);
	const [isLooped, setIsLooped] = useState(true);
	const [volume, setVolume] = useState(0.5);
	const soundRef = useMutable<Sound | undefined>(undefined);

	useEffect(() => {
		const sound = new Instance("Sound");
		sound.Name = "TungTungMusic";
		sound.Volume = volume;
		sound.Looped = isLooped;
		sound.Parent = SoundService;
		soundRef.current = sound;

		const ended = sound.Ended.Connect(() => {
			if (!sound.Looped) {
				setIsPlaying(false);
			}
		});

		return () => {
			ended.Disconnect();
			sound.Stop();
			sound.Destroy();
			soundRef.current = undefined;
		};
	}, []);

	useEffect(() => {
		const sound = soundRef.current;
		if (sound) {
			sound.Volume = volume;
		}
	}, [volume]);

	useEffect(() => {
		const sound = soundRef.current;
		if (sound) {
			sound.Looped = isLooped;
		}
	}, [isLooped]);

	function togglePlay() {
		const sound = soundRef.current;
		if (!sound) {
			return;
		}
		if (isPlaying) {
			sound.Pause();
			setIsPlaying(false);
		} else {
			const cleanId = soundId.gsub("%D+", "")[0];
			if (cleanId !== "") {
				const target = `rbxassetid://${cleanId}`;
				if (sound.SoundId !== target) {
					sound.SoundId = target;
				}
				sound.Play();
				setIsPlaying(true);
			}
		}
	}

	function stopSound() {
		const sound = soundRef.current;
		if (sound) {
			sound.Stop();
		}
		setIsPlaying(false);
	}

	return (
		<Canvas position={scale(0, 1)} anchor={new Vector2(0, 1)}>
			<uiscale Scale={scaleFactor} />
			<Card index={0} page={DashboardPage.Music} theme={theme} size={px(350, 290)} position={new UDim2(0, 0, 1, 0)}>
				<Canvas padding={{ top: 24, left: 24, right: 24, bottom: 24 }}>
					<textlabel
						Text="Music"
						Font="GothamBlack"
						TextSize={20}
						TextColor3={theme.foreground}
						TextXAlignment="Left"
						TextYAlignment="Top"
						Size={px(200, 24)}
						BackgroundTransparency={1}
					/>

					{/* Sound ID input */}
					<Canvas position={px(0, 44)} size={new UDim2(1, 0, 0, 44)}>
						<Fill color={theme.button.background} transparency={theme.button.backgroundTransparency} radius={8} />
						{theme.button.outlined && <Border color={theme.button.foreground} radius={8} transparency={0.8} />}
						<textbox
							Text={soundId}
							PlaceholderText="Enter Roblox Audio ID..."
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
								Text: (rbx) => setSoundId(rbx.Text),
							}}
						/>
					</Canvas>

					{/* Volume slider */}
					<textlabel
						Text={`Volume (${math.round(volume * 100)}%)`}
						Font="GothamBold"
						TextSize={13}
						TextColor3={theme.foreground}
						TextTransparency={0.35}
						TextXAlignment="Left"
						TextYAlignment="Top"
						Position={px(0, 104)}
						Size={new UDim2(1, 0, 0, 18)}
						BackgroundTransparency={1}
					/>
					<BrightSlider
						min={0}
						max={100}
						initialValue={50}
						size={new UDim2(1, 0, 0, 42)}
						position={px(0, 126)}
						radius={8}
						color={theme.slider.background}
						accentColor={theme.highlight.flight}
						borderEnabled={theme.slider.outlined}
						borderColor={theme.slider.foreground}
						transparency={theme.slider.backgroundTransparency}
						indicatorTransparency={theme.slider.indicatorTransparency}
						onValueChanged={(val) => setVolume(val / 100)}
					/>

					{/* Controls */}
					<Canvas position={px(0, 188)} size={new UDim2(1, 0, 0, 48)}>
						<BrightButton
							onActivate={togglePlay}
							size={px(94, 48)}
							position={px(0, 0)}
							radius={8}
							color={isPlaying ? theme.highlight.flight : theme.button.background}
							borderEnabled={theme.button.outlined}
							borderColor={theme.button.foreground}
							transparency={theme.button.backgroundTransparency}
						>
							<textlabel
								Text={isPlaying ? "Pause" : "Play"}
								Font="GothamBold"
								TextSize={15}
								TextColor3={theme.foreground}
								Size={scale(1, 1)}
								BackgroundTransparency={1}
							/>
						</BrightButton>
						<BrightButton
							onActivate={stopSound}
							size={px(94, 48)}
							position={px(104, 0)}
							radius={8}
							color={theme.button.background}
							borderEnabled={theme.button.outlined}
							borderColor={theme.button.foreground}
							transparency={theme.button.backgroundTransparency}
						>
							<textlabel
								Text="Stop"
								Font="GothamBold"
								TextSize={15}
								TextColor3={theme.foreground}
								Size={scale(1, 1)}
								BackgroundTransparency={1}
							/>
						</BrightButton>
						<BrightButton
							onActivate={() => setIsLooped(!isLooped)}
							size={px(94, 48)}
							position={px(208, 0)}
							radius={8}
							color={isLooped ? theme.highlight.jumpHeight : theme.button.background}
							borderEnabled={theme.button.outlined}
							borderColor={theme.button.foreground}
							transparency={theme.button.backgroundTransparency}
						>
							<textlabel
								Text={isLooped ? "Loop: On" : "Loop: Off"}
								Font="GothamBold"
								TextSize={14}
								TextColor3={theme.foreground}
								Size={scale(1, 1)}
								BackgroundTransparency={1}
							/>
						</BrightButton>
					</Canvas>
				</Canvas>
			</Card>
		</Canvas>
	);
}

export default hooked(Music);
