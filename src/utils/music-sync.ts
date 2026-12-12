import { HttpService } from "@rbxts/services";

export interface MusicWidgetState {
	coverAsset?: string;
	isPlaying: boolean;
	volume: number;
}

function getInitialCoverAsset(): string | undefined {
	const loadAsset = getcustomasset ?? getsynasset;
	if (!loadAsset || !isfolder || !isfolder("_orca/music")) {
		return undefined;
	}
	const lastFile = "_orca/music/last.json";
	if (readfile && isfile && isfile(lastFile)) {
		const [ok, decoded] = pcall(() => HttpService.JSONDecode(readfile!(lastFile)) as { id?: string });
		if (ok && typeIs(decoded, "table") && typeIs(decoded.id, "string")) {
			const coverPath = `_orca/music/${decoded.id}.jpg`;
			if (isfile(coverPath)) {
				const [assetOk, asset] = pcall(() => loadAsset(coverPath));
				if (assetOk && typeIs(asset, "string") && asset !== "") {
					return asset;
				}
			}
		}
	}
	if (listfiles) {
		const [ok, files] = pcall(() => listfiles!("_orca/music"));
		if (ok && typeIs(files, "table")) {
			for (const filePath of files as string[]) {
				if (filePath.sub(-4).lower() === ".jpg") {
					const [assetOk, asset] = pcall(() => loadAsset(filePath));
					if (assetOk && typeIs(asset, "string") && asset !== "") {
						return asset;
					}
				}
			}
		}
	}
	return undefined;
}

let state: MusicWidgetState = {
	coverAsset: getInitialCoverAsset(),
	isPlaying: false,
	volume: 0.5,
};

let volumeHandler: ((vol: number) => void) | undefined;
const listeners = new Set<(nextState: MusicWidgetState) => void>();

export function getMusicWidgetState(): MusicWidgetState {
	return state;
}

export function updateMusicWidgetState(partial: Partial<MusicWidgetState>) {
	state = {
		...state,
		...partial,
	};
	for (const listener of listeners) {
		listener(state);
	}
}

export function subscribeMusicWidget(listener: (nextState: MusicWidgetState) => void): () => void {
	listeners.add(listener);
	listener(state);
	return () => {
		listeners.delete(listener);
	};
}

export function registerMusicVolumeHandler(handler: ((vol: number) => void) | undefined) {
	volumeHandler = handler;
}

export function setMusicVolumeFromWidget(vol: number) {
	updateMusicWidgetState({ volume: vol });
	if (volumeHandler) {
		volumeHandler(vol);
	}
}
