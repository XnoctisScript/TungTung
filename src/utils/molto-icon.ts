import { useEffect, useState } from "@rbxts/roact-hooked";

export interface MoltoAsset {
	image: string;
	rectOffset: Vector2;
	rectSize: Vector2;
}

interface MoltoLibrary {
	GetAsset?: (this: unknown, name: string, provider?: string) => {
		Url?: string;
		ImageRectOffset?: Vector2;
		ImageRectSize?: Vector2;
	};
}

const MOLTO_URL = "https://molto.pages.dev/source.lua";

let cachedMolto: MoltoLibrary | undefined;
let moltoLoadAttempted = false;

function getMolto(): MoltoLibrary | undefined {
	if (moltoLoadAttempted) {
		return cachedMolto;
	}
	moltoLoadAttempted = true;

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
	}
	return cachedMolto;
}

export function resolveMoltoIcon(name: string, fallbackImage: string, provider = "fluent"): MoltoAsset {
	const lib = getMolto();
	if (lib && lib.GetAsset) {
		const [ok, asset] = pcall(() => lib.GetAsset!(name, provider));
		if (ok && typeIs(asset, "table")) {
			const record = asset as {
				Url?: string;
				ImageRectOffset?: Vector2;
				ImageRectSize?: Vector2;
			};
			if (typeIs(record.Url, "string") && record.Url !== "") {
				return {
					image: record.Url,
					rectOffset: record.ImageRectOffset ?? Vector2.zero,
					rectSize: record.ImageRectSize ?? Vector2.zero,
				};
			}
		}
	}
	return {
		image: fallbackImage,
		rectOffset: Vector2.zero,
		rectSize: Vector2.zero,
	};
}

export function useMoltoIcon(name: string, fallbackImage: string, provider = "fluent"): MoltoAsset {
	const [asset, setAsset] = useState<MoltoAsset>({
		image: fallbackImage,
		rectOffset: Vector2.zero,
		rectSize: Vector2.zero,
	});

	useEffect(() => {
		let mounted = true;
		task.spawn(() => {
			const resolved = resolveMoltoIcon(name, fallbackImage, provider);
			if (mounted) {
				setAsset(resolved);
			}
		});
		return () => {
			mounted = false;
		};
	}, [name, fallbackImage, provider]);

	return asset;
}
