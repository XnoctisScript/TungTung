import Roact from "@rbxts/roact";
import { hooked, useState } from "@rbxts/roact-hooked";
import { useAppDispatch } from "hooks/common/rodux-hooks";
import { useSpring } from "hooks/common/use-spring";
import { useIsPageOpen } from "hooks/use-current-page";
import { useTheme } from "hooks/use-theme";
import { setDashboardPage } from "store/actions/dashboard.action";
import { DashboardPage, PAGE_TO_ICON, PAGE_TO_INDEX } from "store/models/dashboard.model";
import { hex } from "utils/color3";
import { useMoltoIcon } from "utils/molto-icon";
import { px, scale } from "utils/udim2";

interface Props {
	page: DashboardPage;
}

const TAB_SIZE = px(80, 56);

function NavbarTab({ page }: Props) {
	const theme = useTheme("navbar");
	const isActive = useIsPageOpen(page);
	const dispatch = useAppDispatch();
	const [isHovered, setHovered] = useState(false);
	const musicIcon = useMoltoIcon("music-note-2-24-filled", PAGE_TO_ICON[DashboardPage.Music], "fluent");
	const isMusic = page === DashboardPage.Music;
	const activeSpring = useSpring(isActive ? 1 : 0, { frequency: 4.5, dampingRatio: 0.8 });

	if (isMusic) {
		return (
			<textbutton
				Text=""
				AutoButtonColor={false}
				Active={!isActive}
				Size={px(52, 52)}
				Position={new UDim2(0.5, 0, 0.5, -5)}
				AnchorPoint={new Vector2(0.5, 0.5)}
				BackgroundTransparency={1}
				ZIndex={3}
				Event={{
					Activated: () => dispatch(setDashboardPage(page)),
					MouseEnter: () => setHovered(true),
					MouseLeave: () => setHovered(false),
				}}
			>
				{/* Elevated circular base */}
				<frame
					Size={scale(1, 1)}
					BackgroundColor3={theme.foreground}
					BackgroundTransparency={useSpring(isHovered ? 0.82 : 0.88, {})}
					BorderSizePixel={0}
				>
					<uicorner CornerRadius={new UDim(1, 0)} />
				</frame>

				{/* Accent fill (subtle tint when inactive, full vibrant gradient when active) */}
				<frame
					Size={scale(1, 1)}
					BackgroundColor3={hex("#FFFFFF")}
					BackgroundTransparency={activeSpring.map((a) => 0.72 * (1 - a))}
					BorderSizePixel={0}
				>
					<uicorner CornerRadius={new UDim(1, 0)} />
					<uigradient
						Color={theme.accentGradient.color}
						Transparency={theme.accentGradient.transparency}
						Rotation={theme.accentGradient.rotation}
					/>
				</frame>

				<imagelabel
					Image={musicIcon.image}
					ImageRectOffset={musicIcon.rectOffset}
					ImageRectSize={musicIcon.rectSize}
					ImageColor3={theme.foreground}
					ImageTransparency={useSpring(isActive ? 0 : isHovered ? 0.15 : 0.3, {})}
					Size={px(24, 24)}
					Position={scale(0.5, 0.5)}
					AnchorPoint={new Vector2(0.5, 0.5)}
					BackgroundTransparency={1}
					ZIndex={2}
				/>
			</textbutton>
		);
	}

	return (
		<textbutton
			Text=""
			AutoButtonColor={false}
			Active={!isActive}
			Size={TAB_SIZE}
			Position={scale(PAGE_TO_INDEX[page] / 5, 0)}
			BackgroundTransparency={1}
			Event={{
				Activated: () => dispatch(setDashboardPage(page)),
				MouseEnter: () => setHovered(true),
				MouseLeave: () => setHovered(false),
			}}
		>
			<imagelabel
				Image={isMusic ? musicIcon.image : PAGE_TO_ICON[page]}
				ImageRectOffset={isMusic ? musicIcon.rectOffset : Vector2.zero}
				ImageRectSize={isMusic ? musicIcon.rectSize : Vector2.zero}
				ImageColor3={theme.foreground}
				ImageTransparency={useSpring(isActive ? 0 : isHovered ? 0.5 : 0.75, {})}
				Size={isMusic ? px(26, 26) : px(36, 36)}
				Position={scale(0.5, 0.5)}
				AnchorPoint={new Vector2(0.5, 0.5)}
				BackgroundTransparency={1}
			/>
		</textbutton>
	);
}

export default hooked(NavbarTab);
