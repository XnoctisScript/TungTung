import Roact from "@rbxts/roact";
import { hooked, useEffect, useMutable, useState } from "@rbxts/roact-hooked";
import { HttpService, SoundService } from "@rbxts/services";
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

const MUSIC_FOLDER = "_orca/music";
const ENTRY_HEIGHT = 50;
const ENTRY_PADDING = 8;

interface SoundCloudTranscoding {
	url: string;
	format: {
		protocol: string;
		mime_type: string;
	};
}

interface SoundCloudTrack {
	id: number;
	title: string;
	duration: number;
	track_authorization?: string;
	user?: {
		username?: string;
	};
	media?: {
		transcodings?: SoundCloudTranscoding[];
	};
}

interface SearchTrack {
	id: number;
	title: string;
	artist: string;
	durationText: string;
	transcoding: SoundCloudTranscoding;
	trackAuth: string;
	ext: "mp3" | "m4a";
}

function httpGetRaw(url: string, headers?: Record<string, string>): string {
	const reqFn = syn?.request ?? request;
	if (reqFn) {
		const res = reqFn({
			Url: url,
			Method: "GET",
			Headers: headers ?? {
				"User-Agent": "Mozilla/5.0",
				Origin: "https://soundcloud.com",
				Referer: "https://soundcloud.com/",
			},
		});
		if (res.Success && res.Body !== undefined) {
			return res.Body;
		}
		throw `HTTP ${res.StatusCode}`;
	}
	return game.HttpGetAsync(url);
}

function formatDuration(ms: number): string {
	const totalSeconds = math.floor(ms / 1000);
	const mins = math.floor(totalSeconds / 60);
	const secs = totalSeconds % 60;
	return string.format("%d:%02d", mins, secs);
}

function pickTranscoding(track: SoundCloudTrack): { transcoding: SoundCloudTranscoding; ext: "mp3" | "m4a" } | undefined {
	const list = track.media?.transcodings;
	if (!list) {
		return undefined;
	}
	for (const t of list) {
		if (t.format.protocol === "progressive" && t.format.mime_type === "audio/mpeg") {
			return { transcoding: t, ext: "mp3" };
		}
	}
	for (const t of list) {
		if (t.format.protocol === "hls" && t.format.mime_type === "audio/mpeg") {
			return { transcoding: t, ext: "mp3" };
		}
	}
	for (const t of list) {
		if (t.format.protocol === "hls" && t.format.mime_type.sub(1, 9) === "audio/mp4") {
			return { transcoding: t, ext: "m4a" };
		}
	}
	return undefined;
}

function ensureMusicFolder() {
	if (makefolder) {
		if (!isfolder("_orca")) {
			makefolder("_orca");
		}
		if (!isfolder(MUSIC_FOLDER)) {
			makefolder(MUSIC_FOLDER);
		}
	}
}

function getAssetLoader(): ((path: string) => string) | undefined {
	return getcustomasset ?? getsynasset;
}

function Music() {
	const scaleFactor = useScale();
	const theme = useTheme("home").profile;

	const [query, setQuery] = useState("");
	const [tracks, setTracks] = useState<SearchTrack[]>([]);
	const [status, setStatus] = useState("Search SoundCloud");
	const [nowPlaying, setNowPlaying] = useState("Nothing playing");
	const [isPlaying, setIsPlaying] = useState(false);
	const [isLooped, setIsLooped] = useState(true);
	const [volume, setVolume] = useState(0.5);

	const soundRef = useMutable<Sound | undefined>(undefined);
	const clientIdRef = useMutable<string | undefined>(undefined);
	const busyRef = useMutable(false);

	useEffect(() => {
		ensureMusicFolder();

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
		if (soundRef.current) {
			soundRef.current.Volume = volume;
		}
	}, [volume]);

	useEffect(() => {
		if (soundRef.current) {
			soundRef.current.Looped = isLooped;
		}
	}, [isLooped]);

	function resolveClientId(): string {
		if (clientIdRef.current !== undefined) {
			return clientIdRef.current;
		}
		const html = httpGetRaw("https://soundcloud.com");
		const scriptUrls: string[] = [];
		for (const [url] of string.gmatch(html, 'https://a%-v2%.sndcdn%.com/assets/[^"]+%.js')) {
			scriptUrls.push(url as string);
		}
		for (let i = scriptUrls.size() - 1; i >= 0; i--) {
			const js = httpGetRaw(scriptUrls[i]);
			const [id] = string.match(js, 'client_id:"([a-zA-Z0-9]+)"');
			if (id !== undefined && typeIs(id, "string") && id.size() >= 16) {
				clientIdRef.current = id;
				return id;
			}
		}
		throw "Could not extract SoundCloud client_id";
	}

	function runSearch(searchText?: string) {
		const q = (searchText ?? query).gsub("^%s*(.-)%s*$", "%1")[0];
		if (q === "" || busyRef.current) {
			return;
		}
		busyRef.current = true;
		setStatus("Searching...");

		task.spawn(() => {
			const [ok, err] = pcall(() => {
				const clientId = resolveClientId();
				const encoded = HttpService.UrlEncode(q);
				const body = httpGetRaw(
					`https://api-v2.soundcloud.com/search/tracks?q=${encoded}&client_id=${clientId}&limit=15`,
				);
				const data = HttpService.JSONDecode(body) as { collection?: SoundCloudTrack[] };
				const found: SearchTrack[] = [];
				for (const item of data.collection ?? []) {
					const picked = pickTranscoding(item);
					if (picked !== undefined) {
						found.push({
							id: item.id,
							title: item.title ?? "Unknown Track",
							artist: item.user?.username ?? "Unknown",
							durationText: formatDuration(item.duration ?? 0),
							transcoding: picked.transcoding,
							trackAuth: item.track_authorization ?? "",
							ext: picked.ext,
						});
					}
				}
				setTracks(found);
				setStatus(found.size() > 0 ? `${found.size()} tracks` : "No playable tracks");
			});
			if (!ok) {
				setStatus(`Error: ${tostring(err)}`);
			}
			busyRef.current = false;
		});
	}

	function playTrack(track: SearchTrack) {
		if (busyRef.current) {
			return;
		}
		const loadAsset = getAssetLoader();
		if (!writefile || !loadAsset) {
			setStatus("Executor missing writefile/getcustomasset");
			return;
		}

		busyRef.current = true;
		ensureMusicFolder();
		const filePath = `${MUSIC_FOLDER}/${track.id}.${track.ext}`;

		task.spawn(() => {
			const [ok, err] = pcall(() => {
				if (!isfile(filePath)) {
					setStatus("Resolving stream...");
					const clientId = resolveClientId();
					const mediaRes = HttpService.JSONDecode(
						httpGetRaw(`${track.transcoding.url}?client_id=${clientId}&track_authorization=${track.trackAuth}`),
					) as { url?: string };
					if (mediaRes.url === undefined) {
						throw "Stream URL missing";
					}

					if (track.transcoding.format.protocol === "progressive") {
						setStatus("Downloading...");
						const audioBytes = httpGetRaw(mediaRes.url);
						writefile(filePath, audioBytes);
					} else {
						setStatus("Fetching playlist...");
						const playlist = httpGetRaw(mediaRes.url);
						const chunks: string[] = [];

						const [initUrl] = string.match(playlist, '#EXT%-X%-MAP:URI="([^"]+)"');
						if (initUrl !== undefined && typeIs(initUrl, "string")) {
							chunks.push(httpGetRaw(initUrl));
						}

						const segmentUrls: string[] = [];
						for (const [line] of string.gmatch(playlist, "[^\r\n]+")) {
							const lineStr = line as string;
							if (lineStr.sub(1, 1) !== "#" && lineStr.sub(1, 4) === "http") {
								segmentUrls.push(lineStr);
							}
						}

						for (let i = 0; i < segmentUrls.size(); i++) {
							setStatus(`Downloading ${i + 1}/${segmentUrls.size()}...`);
							chunks.push(httpGetRaw(segmentUrls[i]));
						}
						writefile(filePath, chunks.join(""));
					}
				}

				const sound = soundRef.current;
				if (!sound) {
					throw "Sound missing";
				}
				sound.Stop();
				sound.SoundId = loadAsset(filePath);
				sound.Play();
				setNowPlaying(`${track.title} — ${track.artist}`);
				setIsPlaying(true);
				setStatus("Playing");
			});

			if (!ok) {
				setStatus(`Failed: ${tostring(err)}`);
			}
			busyRef.current = false;
		});
	}

	function togglePlay() {
		const sound = soundRef.current;
		if (!sound || sound.SoundId === "") {
			return;
		}
		if (isPlaying) {
			sound.Pause();
			setIsPlaying(false);
			setStatus("Paused");
		} else {
			sound.Resume();
			setIsPlaying(true);
			setStatus("Playing");
		}
	}

	function stopSound() {
		const sound = soundRef.current;
		if (sound) {
			sound.Stop();
		}
		setIsPlaying(false);
		setStatus("Stopped");
	}

	return (
		<Canvas position={scale(0, 1)} anchor={new Vector2(0, 1)}>
			<uiscale Scale={scaleFactor} />
			<Card index={0} page={DashboardPage.Music} theme={theme} size={px(380, 440)} position={new UDim2(0, 0, 1, 0)}>
				<Canvas padding={{ top: 20, left: 20, right: 20, bottom: 20 }}>
					<textlabel
						Text="SoundCloud"
						Font="GothamBlack"
						TextSize={20}
						TextColor3={theme.foreground}
						TextXAlignment="Left"
						TextYAlignment="Top"
						Size={px(160, 24)}
						BackgroundTransparency={1}
					/>
					<textlabel
						Text={status}
						Font="GothamBold"
						TextSize={12}
						TextColor3={theme.foreground}
						TextTransparency={0.45}
						TextXAlignment="Right"
						TextYAlignment="Center"
						TextTruncate="AtEnd"
						Position={new UDim2(1, -170, 0, 0)}
						Size={px(170, 24)}
						BackgroundTransparency={1}
					/>

					{/* Search bar */}
					<Canvas position={px(0, 36)} size={new UDim2(1, -68, 0, 40)}>
						<Fill color={theme.button.background} transparency={theme.button.backgroundTransparency} radius={8} />
						{theme.button.outlined && <Border color={theme.button.foreground} radius={8} transparency={0.8} />}
						<textbox
							Text={query}
							PlaceholderText="Search any song..."
							PlaceholderColor3={theme.foreground}
							Font="GothamBold"
							TextSize={14}
							TextColor3={theme.foreground}
							TextXAlignment="Left"
							ClearTextOnFocus={false}
							Size={new UDim2(1, -20, 1, 0)}
							Position={px(10, 0)}
							BackgroundTransparency={1}
							Change={{
								Text: (rbx) => setQuery(rbx.Text),
							}}
							Event={{
								FocusLost: (rbx, enterPressed) => {
									if (enterPressed) {
										runSearch(rbx.Text);
									}
								},
							}}
						/>
					</Canvas>
					<BrightButton
						onActivate={() => runSearch()}
						size={px(60, 40)}
						position={new UDim2(1, -60, 0, 36)}
						radius={8}
						color={theme.highlight.flight}
						borderEnabled={theme.button.outlined}
						borderColor={theme.button.foreground}
						transparency={theme.button.backgroundTransparency}
					>
						<textlabel
							Text="Go"
							Font="GothamBlack"
							TextSize={14}
							TextColor3={theme.foreground}
							Size={scale(1, 1)}
							BackgroundTransparency={1}
						/>
					</BrightButton>

					{/* Results */}
					<scrollingframe
						Position={px(0, 88)}
						Size={new UDim2(1, 0, 1, -214)}
						CanvasSize={px(0, tracks.size() * (ENTRY_HEIGHT + ENTRY_PADDING))}
						BackgroundTransparency={1}
						BorderSizePixel={0}
						ScrollBarThickness={0}
						ScrollBarImageTransparency={1}
					>
						{tracks.map((track, index) => (
							<BrightButton
								Key={tostring(track.id)}
								onActivate={() => playTrack(track)}
								size={new UDim2(1, 0, 0, ENTRY_HEIGHT)}
								position={px(0, index * (ENTRY_HEIGHT + ENTRY_PADDING))}
								radius={8}
								color={theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text={track.title}
									Font="GothamBold"
									TextSize={14}
									TextColor3={theme.foreground}
									TextXAlignment="Left"
									TextTruncate="AtEnd"
									Position={px(12, 7)}
									Size={new UDim2(1, -24, 0, 18)}
									BackgroundTransparency={1}
								/>
								<textlabel
									Text={`${track.artist} • ${track.durationText}`}
									Font="Gotham"
									TextSize={12}
									TextColor3={theme.foreground}
									TextTransparency={0.45}
									TextXAlignment="Left"
									TextTruncate="AtEnd"
									Position={px(12, 26)}
									Size={new UDim2(1, -24, 0, 16)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
						))}
					</scrollingframe>

					{/* Now playing + controls */}
					<Canvas position={new UDim2(0, 0, 1, -114)} size={new UDim2(1, 0, 0, 114)}>
						<textlabel
							Text={nowPlaying}
							Font="GothamBold"
							TextSize={13}
							TextColor3={theme.foreground}
							TextTransparency={0.25}
							TextXAlignment="Left"
							TextTruncate="AtEnd"
							Size={new UDim2(1, 0, 0, 18)}
							BackgroundTransparency={1}
						/>
						<BrightSlider
							min={0}
							max={100}
							initialValue={50}
							size={new UDim2(1, 0, 0, 36)}
							position={px(0, 24)}
							radius={8}
							color={theme.slider.background}
							accentColor={theme.highlight.flight}
							borderEnabled={theme.slider.outlined}
							borderColor={theme.slider.foreground}
							transparency={theme.slider.backgroundTransparency}
							indicatorTransparency={theme.slider.indicatorTransparency}
							onValueChanged={(val) => setVolume(val / 100)}
						/>
						<Canvas position={px(0, 70)} size={new UDim2(1, 0, 0, 44)}>
							<BrightButton
								onActivate={togglePlay}
								size={px(106, 44)}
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
									TextSize={14}
									TextColor3={theme.foreground}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
							<BrightButton
								onActivate={stopSound}
								size={px(106, 44)}
								position={px(117, 0)}
								radius={8}
								color={theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text="Stop"
									Font="GothamBold"
									TextSize={14}
									TextColor3={theme.foreground}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
							<BrightButton
								onActivate={() => setIsLooped(!isLooped)}
								size={px(106, 44)}
								position={px(234, 0)}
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
				</Canvas>
			</Card>
		</Canvas>
	);
}

export default hooked(Music);
