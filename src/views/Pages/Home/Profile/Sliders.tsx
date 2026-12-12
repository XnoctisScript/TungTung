import Roact from "@rbxts/roact";
import { hooked, useBinding, useEffect, useState } from "@rbxts/roact-hooked";
import { UserInputService } from "@rbxts/services";
import Border from "components/Border";
import BrightButton from "components/BrightButton";
import BrightSlider from "components/BrightSlider";
import Canvas from "components/Canvas";
import { SpringOptions } from "hooks/common/flipper-hooks";
import { useAppDispatch, useAppSelector, useAppStore } from "hooks/common/rodux-hooks";
import { useSpring } from "hooks/common/use-spring";
import { useTheme } from "hooks/use-theme";
import { clearHint, setHint } from "store/actions/dashboard.action";
import { setJobActive, setJobValue } from "store/actions/jobs.action";
import { removeShortcut, setShortcut } from "store/actions/options.action";
import { JobsWithValue } from "store/models/jobs.model";
import { px } from "utils/udim2";

const JOB_TO_SHORTCUT: Record<keyof JobsWithValue<number>, string> = {
	flight: "toggleFlight",
	walkSpeed: "setSpeed",
	jumpHeight: "setJumpHeight",
};

const SPRING_OPTIONS: SpringOptions = {
	frequency: 5,
};

function Sliders() {
	return (
		<Canvas size={px(278, 187)} position={px(0, 24)}>
			<Slider
				display="Flight"
				hint="<font face='GothamBlack'>Configure flight</font> in studs per second"
				jobName="flight"
				units="studs/s"
				min={10}
				max={100}
				position={0}
			/>
			<Slider
				display="Speed"
				hint="<font face='GothamBlack'>Configure CFrame speed</font> in studs per second"
				jobName="walkSpeed"
				units="studs/s"
				min={0}
				max={100}
				position={69}
			/>
			<Slider
				display="Jump"
				hint="<font face='GothamBlack'>Configure height</font> in studs"
				jobName="jumpHeight"
				units="studs"
				min={0}
				max={500}
				position={138}
				connectBottomRight
			/>
		</Canvas>
	);
}

export default Sliders;

function SliderComponent(props: {
	display: string;
	hint: string;
	jobName: keyof JobsWithValue<number>;
	units: string;
	min: number;
	max: number;
	position: number;
	connectBottomRight?: boolean;
}) {
	const theme = useTheme("home").profile;
	const store = useAppStore();
	const dispatch = useAppDispatch();

	const job = useAppSelector((state) => state.jobs[props.jobName]);
	const shortcutAction = JOB_TO_SHORTCUT[props.jobName];
	const shortcut = useAppSelector((state) => state.options.shortcuts[shortcutAction]);
	const shortcutEnum = Enum.KeyCode.GetEnumItems().find((item) => item.Value === shortcut);
	const [value, setValue] = useBinding(job.value); // Update for animation
	const [hovered, setHovered] = useState(false);
	const [binding, setBinding] = useState(false);

	useEffect(() => {
		if (!binding) {
			return;
		}
		const handle = UserInputService.InputBegan.Connect((input, gameProcessed) => {
			if (gameProcessed) {
				return;
			}
			if (input.UserInputType === Enum.UserInputType.MouseButton1) {
				setBinding(false);
				return;
			}
			switch (input.KeyCode) {
				case Enum.KeyCode.Unknown:
					break;
				case Enum.KeyCode.Escape:
				case Enum.KeyCode.Backspace:
					dispatch(removeShortcut(shortcutAction));
					setBinding(false);
					break;
				case Enum.KeyCode.Return:
					setBinding(false);
					break;
				default:
					dispatch(setShortcut(shortcutAction, input.KeyCode.Value));
					setBinding(false);
					break;
			}
		});
		return () => handle.Disconnect();
	}, [binding, shortcutAction]);

	useEffect(() => {
		if (binding || shortcut === undefined) {
			return;
		}
		const handle = UserInputService.InputBegan.Connect((input, gameProcessed) => {
			if (!gameProcessed && input.KeyCode.Value === shortcut) {
				const currentActive = store.getState().jobs[props.jobName].active;
				dispatch(setJobActive(props.jobName, !currentActive));
			}
		});
		return () => handle.Disconnect();
	}, [binding, shortcut, props.jobName]);

	const accent = theme.highlight[props.jobName];

	const buttonBackground = useSpring(
		binding
			? accent
			: hovered
			? theme.button.backgroundHovered ?? theme.button.background.Lerp(accent, 0.1)
			: theme.button.background,
		{},
	);
	const buttonForeground = useSpring(
		binding && theme.button.foregroundAccent ? theme.button.foregroundAccent : theme.foreground,
		{},
	);

	return (
		<Canvas size={px(278, 49)} position={px(0, props.position)}>
			{/* Left: Slider (right corners clipped flat at x=193) */}
			<Canvas size={px(193, 49)} position={px(0, 0)} clipsDescendants>
				<BrightSlider
					onValueChanged={setValue}
					onRelease={() => dispatch(setJobValue(props.jobName, math.round(value.getValue())))}
					min={props.min}
					max={props.max}
					initialValue={job.value}
					size={px(201, 49)}
					position={px(0, 0)}
					radius={8}
					color={theme.slider.background}
					accentColor={accent}
					borderEnabled={false}
					borderColor={theme.slider.foreground}
					transparency={theme.slider.backgroundTransparency}
					indicatorTransparency={theme.slider.indicatorTransparency}
				/>
			</Canvas>

			{/* Right: Keybind (left corners clipped flat at x=193) */}
			<Canvas size={px(85, 49)} position={px(193, 0)} clipsDescendants>
				<BrightButton
					onActivate={() => setBinding(!binding)}
					onHover={(hovered) => {
						if (hovered) {
							setHovered(true);
							dispatch(setHint(props.hint));
						} else {
							setHovered(false);
							dispatch(clearHint());
						}
					}}
					size={px(93, props.connectBottomRight ? 57 : 49)}
					position={px(-8, 0)}
					radius={8}
					color={buttonBackground}
					borderEnabled={false}
					borderColor={buttonForeground}
					transparency={theme.button.backgroundTransparency}
				>
					<textlabel
						Font="GothamBold"
						Text={binding ? "..." : shortcutEnum ? shortcutEnum.Name : ""}
						TextSize={14}
						TextColor3={buttonForeground}
						TextXAlignment="Center"
						TextYAlignment="Center"
						TextTruncate="AtEnd"
						TextTransparency={useSpring(
							binding
								? 0
								: hovered
								? theme.button.foregroundTransparency - 0.25
								: theme.button.foregroundTransparency,
							{},
						)}
						Size={px(85, 49)}
						Position={px(8, 0)}
						BackgroundTransparency={1}
					/>
				</BrightButton>
			</Canvas>

			{/* Center divider */}
			<frame
				Size={px(1, 47)}
				Position={px(193, 1)}
				BackgroundColor3={theme.slider.foreground}
				BackgroundTransparency={0.8}
				BorderSizePixel={0}
			/>

			{/* Unified outer border */}
			{(theme.slider.outlined || theme.button.outlined) &&
				(props.connectBottomRight ? (
					<>
						<Canvas size={px(194, 49)} position={px(0, 0)} clipsDescendants>
							<Canvas size={px(202, 49)}>
								<Border color={theme.slider.foreground} radius={8} transparency={0.8} />
							</Canvas>
						</Canvas>
						<Canvas size={px(85, 49)} position={px(193, 0)} clipsDescendants>
							<Canvas size={px(93, 57)} position={px(-8, 0)}>
								<Border color={theme.slider.foreground} radius={8} transparency={0.8} />
							</Canvas>
						</Canvas>
					</>
				) : (
					<Border color={theme.slider.foreground} radius={8} transparency={0.8} />
				))}
		</Canvas>
	);
}

const Slider = hooked(SliderComponent);
