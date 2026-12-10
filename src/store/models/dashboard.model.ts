export enum DashboardPage {
	Home = "home",
	Apps = "apps",
	Scripts = "scripts",
	Music = "music",
	Search = "search",
	Options = "options",
}

export interface DashboardState {
	page: DashboardPage;
	isOpen: boolean;
	hint: string | undefined;
	apps: {
		playerSelected?: string;
	};
}

export const PAGE_TO_INDEX: Record<DashboardPage, number> = {
	[DashboardPage.Home]: 0,
	[DashboardPage.Apps]: 1,
	[DashboardPage.Scripts]: 2,
	[DashboardPage.Music]: 3,
	[DashboardPage.Search]: 4,
	[DashboardPage.Options]: 5,
};

export const PAGE_TO_ICON: Record<DashboardPage, string> = {
	[DashboardPage.Home]: "rbxassetid://8992031167",
	[DashboardPage.Apps]: "rbxassetid://8992031246",
	[DashboardPage.Scripts]: "rbxassetid://8992030918",
	[DashboardPage.Music]: "rbxassetid://6034328955",
	[DashboardPage.Search]: "rbxassetid://6031154871",
	[DashboardPage.Options]: "rbxassetid://8992031056",
};
