import Roact from "@rbxts/roact";
import { hooked, useState } from "@rbxts/roact-hooked";
import { useAppDispatch } from "hooks/common/rodux-hooks";
import { useSpring } from "hooks/common/use-spring";
import { useIsPageOpen } from "hooks/use-current-page";
import { useTheme } from "hooks/use-theme";
import { setDashboardPage } from "store/actions/dashboard.action";
import { DashboardPage, PAGE_TO_ICON, PAGE_TO_INDEX } from "store/models/dashboard.model";
import { useMoltoIcon } from "utils/molto-icon";
import { px, scale } from "utils/udim2";

interface Props {
	page: DashboardPage;
}

const TAB_SIZE = px(80, 56);

const PAGE_TO_FLUENT_ICON: Record<DashboardPage, string> = {
	[DashboardPage.Home]: "home-24-filled",
	[DashboardPage.Apps]: "apps-24-filled",
	[DashboardPage.Scripts]: "script-24-filled",
	[DashboardPage.Music]: "music-note-2-24-filled",
	[DashboardPage.Options]: "settings-24-filled",
};

function NavbarTab({ page }: Props) {
	const theme = useTheme("navbar");
	const isActive = useIsPageOpen(page);
	const dispatch = useAppDispatch();
	const [isHovered, setHovered] = useState(false);
	const icon = useMoltoIcon(PAGE_TO_FLUENT_ICON[page], PAGE_TO_ICON[page], "fluent");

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
				Image={icon.image}
				ImageRectOffset={icon.rectOffset}
				ImageRectSize={icon.rectSize}
				ImageColor3={theme.foreground}
				ImageTransparency={useSpring(isActive ? 0 : isHovered ? 0.5 : 0.75, {})}
				Size={px(24, 24)}
				Position={scale(0.5, 0.5)}
				AnchorPoint={new Vector2(0.5, 0.5)}
				BackgroundTransparency={1}
			/>
		</textbutton>
	);
}

export default hooked(NavbarTab);
