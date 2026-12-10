import Roact from "@rbxts/roact";
import { hooked, useBinding, useState } from "@rbxts/roact-hooked";
import Border from "components/Border";
import BrightButton from "components/BrightButton";
import BrightSlider from "components/BrightSlider";
import Canvas from "components/Canvas";
import { SpringOptions } from "hooks/common/flipper-hooks";
import { useAppDispatch, useAppSelector } from "hooks/common/rodux-hooks";
import { useSpring } from "hooks/common/use-spring";
import { useTheme } from "hooks/use-theme";
import { clearHint, setHint } from "store/actions/dashboard.action";
import { setJobActive, setJobValue } from "store/actions/jobs.action";
import { JobsWithValue } from "store/models/jobs.model";
import { px, scale } from "utils/udim2";

const SPRING_OPTIONS: SpringOptions = {
	frequency: 5,
};

function Sliders() {
	return (
		<Canvas size={px(278, 187)} position={px(0, 294)}>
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
}) {
	const theme = useTheme("home").profile;
	const dispatch = useAppDispatch();

	const job = useAppSelector((state) => state.jobs[props.jobName]);
	const [value, setValue] = useBinding(job.value); // Update for animation
	const [hovered, setHovered] = useState(false);

	const accent = theme.highlight[props.jobName];

	const buttonBackground = useSpring(
		job.active
			? accent
			: hovered
			? theme.button.backgroundHovered ?? theme.button.background.Lerp(accent, 0.1)
			: theme.button.background,
		{},
	);
	const buttonForeground = useSpring(
		job.active && theme.button.foregroundAccent ? theme.button.foregroundAccent : theme.foreground,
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

			{/* Right: Toggle Button (left corners clipped flat at x=193) */}
			<Canvas size={px(85, 49)} position={px(193, 0)} clipsDescendants>
				<BrightButton
					onActivate={() => dispatch(setJobActive(props.jobName, !job.active))}
					onHover={(hovered) => {
						if (hovered) {
							setHovered(true);
							dispatch(setHint(props.hint));
						} else {
							setHovered(false);
							dispatch(clearHint());
						}
					}}
					size={px(93, 49)}
					position={px(-8, 0)}
					radius={8}
					color={buttonBackground}
					borderEnabled={false}
					borderColor={buttonForeground}
					transparency={theme.button.backgroundTransparency}
				>
					<textlabel
						Font="GothamBold"
						Text={props.display}
						TextSize={15}
						TextColor3={buttonForeground}
						TextXAlignment="Center"
						TextYAlignment="Center"
						TextTransparency={useSpring(
							job.active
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
			{(theme.slider.outlined || theme.button.outlined) && (
				<Border color={theme.slider.foreground} radius={8} transparency={0.8} />
			)}
		</Canvas>
	);
}

const Slider = hooked(SliderComponent);
