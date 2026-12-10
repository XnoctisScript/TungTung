import { useEffect, useState } from "@rbxts/roact-hooked";

export interface MoltoAsset {
	image: string;
	rectOffset: Vector2;
	rectSize: Vector2;
}

interface MoltoLibrary {
	GetAsset?: (name: string, provider?: string) => unknown;
	PreloadAsync?: (names: string[], provider?: string) => unknown;
}

const MOLTO_URL = "https://molto.pages.dev/source.lua";
const FLUENT_PRELOAD = [
	"home-24-filled",
	"apps-24-filled",
	"script-24-filled",
	"music-note-2-24-filled",
	"settings-24-filled",
	"scan-camera-24-filled",
	"arrow-swap-24-filled",
	"arrow-sync-24-filled",
	"location-24-filled",
	"eye-off-24-filled",
	"scan-object-24-filled",
	"video-person-24-filled",
	"play-24-filled",
	"pause-24-filled",
	"previous-24-filled",
	"next-24-filled",
	"arrow-shuffle-24-filled",
	"search-24-filled",
	"comment-quote-24-filled",
];

let cachedMolto: MoltoLibrary | undefined;
let loadingMolto = false;
let loadFinished = false;
const waiters: Array<(lib: MoltoLibrary | undefined) => void> = [];
const assetCache = new Map<string, MoltoAsset>();

function ensureMoltoLoaded(callback: (lib: MoltoLibrary | undefined) => void) {
	if (loadFinished) {
		callback(cachedMolto);
		return;
	}
	waiters.push(callback);
	if (loadingMolto) {
		return;
	}
	loadingMolto = true;

	task.spawn(() => {
		const [ok, lib] = pcall(() => {
			const source = game.HttpGetAsync(MOLTO_URL);
			const [loader] = loadstring(source);
			if (typeIs(loader, "function")) {
				return loader() as MoltoLibrary;
			}
			return undefined;
		});

		if (ok && typeIs(lib, "table")) {
			cachedMolto = lib as MoltoLibrary;
			if (cachedMolto.PreloadAsync) {
				pcall(() => cachedMolto!.PreloadAsync!(FLUENT_PRELOAD, "fluent"));
			}
		}

		loadFinished = true;
		loadingMolto = false;
		const callbacks = [...waiters];
		waiters.clear();
		for (const cb of callbacks) {
			cb(cachedMolto);
		}
	});
}

function getAssetFromLib(lib: MoltoLibrary | undefined, name: string, fallbackImage: string, provider: string): MoltoAsset {
	const cacheKey = `${provider}:${name}`;
	const cached = assetCache.get(cacheKey);
	if (cached) {
		return cached;
	}

	if (lib && lib.GetAsset) {
		const [ok, asset] = pcall(() => lib.GetAsset!(name, provider));
		if (ok && typeIs(asset, "table")) {
			const record = asset as {
				Url?: string;
				ImageRectOffset?: Vector2;
				ImageRectSize?: Vector2;
			};
			if (typeIs(record.Url, "string") && record.Url !== "") {
				const resolved: MoltoAsset = {
					image: record.Url,
					rectOffset: record.ImageRectOffset ?? Vector2.zero,
					rectSize: record.ImageRectSize ?? Vector2.zero,
				};
				assetCache.set(cacheKey, resolved);
				return resolved;
			}
		}
	}

	return {
		image: fallbackImage,
		rectOffset: Vector2.zero,
		rectSize: Vector2.zero,
	};
}

export function useMoltoIcon(name: string, fallbackImage = "", provider = "fluent"): MoltoAsset {
	const [asset, setAsset] = useState<MoltoAsset>(() => {
		const cached = assetCache.get(`${provider}:${name}`);
		if (cached) {
			return cached;
		}
		return {
			image: fallbackImage,
			rectOffset: Vector2.zero,
			rectSize: Vector2.zero,
		};
	});

	useEffect(() => {
		let mounted = true;
		ensureMoltoLoaded((lib) => {
			if (!mounted) {
				return;
			}
			const resolved = getAssetFromLib(lib, name, fallbackImage, provider);
			setAsset(resolved);
		});
		return () => {
			mounted = false;
		};
	}, [name, fallbackImage, provider]);

	return asset;
}
