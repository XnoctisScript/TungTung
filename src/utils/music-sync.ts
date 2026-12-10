export interface MusicWidgetState {
	coverAsset?: string;
	isPlaying: boolean;
	volume: number;
}

let state: MusicWidgetState = {
	coverAsset: undefined,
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
