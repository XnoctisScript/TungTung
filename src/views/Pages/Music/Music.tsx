import Roact from "@rbxts/roact";
import { hooked, useEffect, useMutable, useState } from "@rbxts/roact-hooked";
import { HttpService, RunService, SoundService } from "@rbxts/services";
import Border from "components/Border";
import BrightButton from "components/BrightButton";
import BrightSlider from "components/BrightSlider";
import Canvas from "components/Canvas";
import Card from "components/Card";
import Fill from "components/Fill";
import Glow, { GlowRadius } from "components/Glow";
import { useScale } from "hooks/use-scale";
import { useTheme } from "hooks/use-theme";
import { DashboardPage } from "store/models/dashboard.model";
import { px, scale } from "utils/udim2";

const MUSIC_FOLDER = "_orca/music";
const META_FILE = `${MUSIC_FOLDER}/meta.json`;
const ENTRY_HEIGHT = 48;
const ENTRY_PADDING = 8;
const LYRIC_HEIGHT = 28;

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
	artwork_url?: string;
	track_authorization?: string;
	user?: {
		username?: string;
		avatar_url?: string;
	};
	media?: {
		transcodings?: SoundCloudTranscoding[];
	};
}

interface TrackItem {
	id: string;
	title: string;
	artist: string;
	durationMs: number;
	durationText: string;
	artworkUrl?: string;
	transcoding?: SoundCloudTranscoding;
	trackAuth?: string;
	localPath?: string;
	coverAsset?: string;
}

interface LyricLine {
	time?: number;
	text: string;
}

interface LrcLibEntry {
	syncedLyrics?: string;
	plainLyrics?: string;
}

type TrackMetaMap = Record<string, { title: string; artist: string; durationMs: number; artworkUrl?: string }>;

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

function formatSeconds(sec: number): string {
	const total = math.max(0, math.floor(sec));
	return string.format("%d:%02d", math.floor(total / 60), total % 60);
}

function pickMp3Transcoding(track: SoundCloudTrack): SoundCloudTranscoding | undefined {
	const list = track.media?.transcodings;
	if (!list) {
		return undefined;
	}
	for (const t of list) {
		if (t.format.protocol === "progressive" && t.format.mime_type === "audio/mpeg") {
			return t;
		}
	}
	for (const t of list) {
		if (t.format.protocol === "hls" && t.format.mime_type === "audio/mpeg") {
			return t;
		}
	}
	return undefined;
}

function getArtworkUrl(track: SoundCloudTrack): string | undefined {
	const raw = track.artwork_url ?? track.user?.avatar_url;
	if (raw === undefined || raw === "") {
		return undefined;
	}
	return raw.gsub("-large", "-t500x500")[0];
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

function loadMeta(): TrackMetaMap {
	if (!readfile || !isfile(META_FILE)) {
		return {};
	}
	const [ok, decoded] = pcall(() => HttpService.JSONDecode(readfile!(META_FILE)) as TrackMetaMap);
	return ok && typeIs(decoded, "table") ? decoded : {};
}

function saveMetaMap(meta: TrackMetaMap) {
	if (!writefile) {
		return;
	}
	ensureMusicFolder();
	pcall(() => writefile!(META_FILE, HttpService.JSONEncode(meta)));
}

function saveTrackMeta(track: TrackItem) {
	const meta = loadMeta();
	meta[track.id] = {
		title: track.title,
		artist: track.artist,
		durationMs: track.durationMs,
		artworkUrl: track.artworkUrl,
	};
	saveMetaMap(meta);
}

function loadOrDownloadCover(trackId: string, artworkUrl?: string): string | undefined {
	const loadAsset = getAssetLoader();
	if (!loadAsset) {
		return undefined;
	}
	const coverPath = `${MUSIC_FOLDER}/${trackId}.jpg`;
	if (isfile(coverPath)) {
		return loadAsset(coverPath);
	}
	if (artworkUrl !== undefined && artworkUrl !== "" && writefile) {
		const [ok, bytes] = pcall(() => httpGetRaw(artworkUrl));
		if (ok && typeIs(bytes, "string") && bytes.size() > 100) {
			writefile(coverPath, bytes);
			return loadAsset(coverPath);
		}
	}
	return undefined;
}

function scanLocalTracks(): TrackItem[] {
	if (!listfiles || !isfolder(MUSIC_FOLDER)) {
		return [];
	}
	const meta = loadMeta();
	const loadAsset = getAssetLoader();
	const found: TrackItem[] = [];
	const [ok, files] = pcall(() => listfiles!(MUSIC_FOLDER));
	if (!ok || !typeIs(files, "table")) {
		return [];
	}
	for (const filePath of files as string[]) {
		if (filePath.sub(-4).lower() === ".mp3") {
			const [id] = string.match(filePath, "([^/\\]+)%.mp3$");
			const key = typeIs(id, "string") ? id : filePath;
			const info = meta[key];
			const coverPath = `${MUSIC_FOLDER}/${key}.jpg`;
			found.push({
				id: key,
				title: info?.title ?? `Track ${key}`,
				artist: info?.artist ?? "Saved (.mp3)",
				durationMs: info?.durationMs ?? 0,
				durationText: info && info.durationMs > 0 ? formatSeconds(info.durationMs / 1000) : "Saved",
				artworkUrl: info?.artworkUrl,
				localPath: filePath,
				coverAsset: loadAsset && isfile(coverPath) ? loadAsset(coverPath) : undefined,
			});
		}
	}
	return found;
}

function parseLyrics(entry: LrcLibEntry): { lines: LyricLine[]; synced: boolean } {
	if (entry.syncedLyrics !== undefined && entry.syncedLyrics !== "") {
		const lines: LyricLine[] = [];
		for (const [rawLine] of string.gmatch(entry.syncedLyrics, "[^\r\n]+")) {
			const lineStr = rawLine as string;
			const [minStr, secStr, text] = string.match(lineStr, "^%[(%d+):([%d%.]+)%](.*)$");
			if (typeIs(minStr, "string") && typeIs(secStr, "string") && typeIs(text, "string")) {
				const mins = tonumber(minStr) ?? 0;
				const secs = tonumber(secStr) ?? 0;
				const trimmed = text.gsub("^%s*(.-)%s*$", "%1")[0];
				if (trimmed !== "") {
					lines.push({ time: mins * 60 + secs, text: trimmed });
				}
			}
		}
		if (lines.size() > 0) {
			return { lines, synced: true };
		}
	}
	if (entry.plainLyrics !== undefined && entry.plainLyrics !== "") {
		const lines: LyricLine[] = [];
		for (const [rawLine] of string.gmatch(entry.plainLyrics, "[^\r\n]+")) {
			const trimmed = (rawLine as string).gsub("^%s*(.-)%s*$", "%1")[0];
			if (trimmed !== "") {
				lines.push({ text: trimmed });
			}
		}
		return { lines, synced: false };
	}
	return { lines: [], synced: false };
}

function cleanQueryForLyrics(title: string): string {
	return title
		.gsub("%b()", "")[0]
		.gsub("%b[]", "")[0]
		.gsub("by%s+@%S+", "")[0]
		.gsub("%s+", " ")[0]
		.gsub("^%s*(.-)%s*$", "%1")[0];
}

function Music() {
	const scaleFactor = useScale();
	const theme = useTheme("home").profile;
	const accent = theme.highlight.flight;

	const [browserTab, setBrowserTab] = useState<"search" | "queue">("search");
	const [query, setQuery] = useState("");
	const [searchResults, setSearchResults] = useState<TrackItem[]>([]);
	const [queue, setQueue] = useState<TrackItem[]>(() => scanLocalTracks());
	const [currentTrack, setCurrentTrack] = useState<TrackItem | undefined>(undefined);
	const [status, setStatus] = useState("Ready");
	const [isPlaying, setIsPlaying] = useState(false);
	const [isLooped, setIsLooped] = useState(false);
	const [isShuffled, setIsShuffled] = useState(false);
	const [volume, setVolume] = useState(0.5);
	const [timePos, setTimePos] = useState(0);
	const [timeLen, setTimeLen] = useState(0);
	const [eqClock, setEqClock] = useState(0);

	const [lyrics, setLyrics] = useState<LyricLine[]>([]);
	const [lyricsSynced, setLyricsSynced] = useState(false);
	const [lyricsStatus, setLyricsStatus] = useState("Play a song");

	const soundRef = useMutable<Sound | undefined>(undefined);
	const lyricsScrollRef = Roact.createRef<ScrollingFrame>();
	const clientIdRef = useMutable<string | undefined>(undefined);
	const busyRef = useMutable(false);
	const queueRef = useMutable(queue);
	const currentRef = useMutable(currentTrack);
	const loopRef = useMutable(isLooped);
	const shuffleRef = useMutable(isShuffled);

	queueRef.current = queue;
	currentRef.current = currentTrack;
	loopRef.current = isLooped;
	shuffleRef.current = isShuffled;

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

	// Backfill real titles, artists, and covers for any old saved Track <id> files.
	useEffect(() => {
		const missingIds = queue
			.filter((t) => t.title.sub(1, 6) === "Track " && tonumber(t.id) !== undefined)
			.map((t) => t.id);
		if (missingIds.size() === 0) {
			return;
		}
		task.spawn(() => {
			pcall(() => {
				const clientId = resolveClientId();
				const idsParam = missingIds.join(",");
				const body = httpGetRaw(`https://api-v2.soundcloud.com/tracks?ids=${idsParam}&client_id=${clientId}`);
				const items = HttpService.JSONDecode(body) as SoundCloudTrack[];
				const meta = loadMeta();
				const byId = new Map<string, SoundCloudTrack>();
				for (const item of items) {
					const idStr = tostring(item.id);
					byId.set(idStr, item);
					meta[idStr] = {
						title: item.title ?? `Track ${idStr}`,
						artist: item.user?.username ?? "Unknown",
						durationMs: item.duration ?? 0,
						artworkUrl: getArtworkUrl(item),
					};
				}
				saveMetaMap(meta);
				setQueue((prev) =>
					prev.map((t) => {
						const found = byId.get(t.id);
						if (!found) {
							return t;
						}
						const artUrl = getArtworkUrl(found);
						return {
							...t,
							title: found.title ?? t.title,
							artist: found.user?.username ?? t.artist,
							durationMs: found.duration ?? t.durationMs,
							durationText: found.duration > 0 ? formatSeconds(found.duration / 1000) : t.durationText,
							artworkUrl: artUrl,
							coverAsset: t.coverAsset ?? loadOrDownloadCover(t.id, artUrl),
						};
					}),
				);
			});
		});
	}, []);

	useEffect(() => {
		ensureMusicFolder();

		const sound = new Instance("Sound");
		sound.Name = "TungTungMusic";
		sound.Volume = volume;
		sound.Looped = isLooped;
		sound.Parent = SoundService;
		soundRef.current = sound;

		const ended = sound.Ended.Connect(() => {
			if (loopRef.current) {
				return;
			}
			const list = queueRef.current;
			const cur = currentRef.current;
			if (list.size() > 0 && cur) {
				const idx = list.findIndex((t) => t.id === cur.id);
				const nextIdx = shuffleRef.current ? math.random(0, list.size() - 1) : (idx + 1) % list.size();
				if (list[nextIdx] && (list.size() > 1 || nextIdx !== idx)) {
					playTrack(list[nextIdx]);
					return;
				}
			}
			setIsPlaying(false);
			setTimePos(0);
		});

		const heartbeat = RunService.Heartbeat.Connect((dt) => {
			if (sound.IsPlaying) {
				setTimePos(sound.TimePosition);
				setTimeLen(sound.TimeLength);
				setEqClock((c) => c + dt);
			}
		});

		return () => {
			ended.Disconnect();
			heartbeat.Disconnect();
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

	// Fetch lyrics whenever the active track changes.
	useEffect(() => {
		if (!currentTrack) {
			setLyrics([]);
			setLyricsSynced(false);
			setLyricsStatus("Play a song");
			return;
		}
		const trackId = currentTrack.id;
		const cleanTitle = cleanQueryForLyrics(currentTrack.title);
		setLyrics([]);
		setLyricsStatus("Searching...");

		task.spawn(() => {
			const [ok] = pcall(() => {
				const q = HttpService.UrlEncode(cleanTitle);
				const body = httpGetRaw(`https://lrclib.net/api/search?q=${q}`, { "User-Agent": "TungTung/1.0" });
				const results = HttpService.JSONDecode(body) as LrcLibEntry[];
				if (currentRef.current?.id !== trackId) {
					return;
				}
				for (const entry of results) {
					const parsed = parseLyrics(entry);
					if (parsed.lines.size() > 0) {
						setLyrics(parsed.lines);
						setLyricsSynced(parsed.synced);
						setLyricsStatus(parsed.synced ? "Synced" : "Lyrics");
						return;
					}
				}
				setLyricsStatus("No lyrics found");
			});
			if (!ok && currentRef.current?.id === trackId) {
				setLyricsStatus("No lyrics found");
			}
		});
	}, [currentTrack?.id]);

	let activeLyricIndex = -1;
	if (lyricsSynced && lyrics.size() > 0) {
		for (let i = 0; i < lyrics.size(); i++) {
			const t = lyrics[i].time;
			if (t !== undefined && timePos >= t) {
				activeLyricIndex = i;
			}
		}
	}

	useEffect(() => {
		const scroller = lyricsScrollRef.getValue();
		if (scroller && activeLyricIndex >= 0) {
			const targetY = math.max(0, activeLyricIndex * (LYRIC_HEIGHT + 4) - 120);
			scroller.CanvasPosition = new Vector2(0, targetY);
		}
	}, [activeLyricIndex]);

	function runSearch(searchText?: string) {
		const q = (searchText ?? query).gsub("^%s*(.-)%s*$", "%1")[0];
		if (q === "") {
			setSearchResults([]);
			return;
		}
		if (busyRef.current) {
			return;
		}
		busyRef.current = true;
		setBrowserTab("search");
		setStatus("Searching...");

		task.spawn(() => {
			const [ok, err] = pcall(() => {
				const clientId = resolveClientId();
				const encoded = HttpService.UrlEncode(q);
				const body = httpGetRaw(
					`https://api-v2.soundcloud.com/search/tracks?q=${encoded}&client_id=${clientId}&limit=50`,
				);
				const data = HttpService.JSONDecode(body) as { collection?: SoundCloudTrack[] };
				const found: TrackItem[] = [];
				for (const item of data.collection ?? []) {
					const mp3 = pickMp3Transcoding(item);
					if (mp3 !== undefined) {
						found.push({
							id: tostring(item.id),
							title: item.title ?? "Unknown Track",
							artist: item.user?.username ?? "Unknown",
							durationMs: item.duration ?? 0,
							durationText: formatSeconds((item.duration ?? 0) / 1000),
							artworkUrl: getArtworkUrl(item),
							transcoding: mp3,
							trackAuth: item.track_authorization ?? "",
						});
					}
				}
				setSearchResults(found);
				setStatus(found.size() > 0 ? `${found.size()} tracks` : "No MP3 tracks");
			});
			if (!ok) {
				setStatus(`Error: ${tostring(err)}`);
			}
			busyRef.current = false;
		});
	}

	function playTrack(track: TrackItem) {
		if (busyRef.current) {
			return;
		}
		const loadAsset = getAssetLoader();
		if (!writefile || !loadAsset) {
			setStatus("Missing writefile/getcustomasset");
			return;
		}

		busyRef.current = true;
		ensureMusicFolder();
		const filePath = track.localPath ?? `${MUSIC_FOLDER}/${track.id}.mp3`;

		task.spawn(() => {
			const [ok, err] = pcall(() => {
				if (!isfile(filePath)) {
					if (!track.transcoding) {
						throw "No stream";
					}
					setStatus("Resolving...");
					const clientId = resolveClientId();
					const mediaRes = HttpService.JSONDecode(
						httpGetRaw(
							`${track.transcoding.url}?client_id=${clientId}&track_authorization=${track.trackAuth ?? ""}`,
						),
					) as { url?: string };
					if (mediaRes.url === undefined) {
						throw "Stream URL missing";
					}

					if (track.transcoding.format.protocol === "progressive") {
						setStatus("Downloading...");
						writefile(filePath, httpGetRaw(mediaRes.url));
					} else {
						setStatus("Fetching playlist...");
						const playlist = httpGetRaw(mediaRes.url);
						const segmentUrls: string[] = [];
						for (const [line] of string.gmatch(playlist, "[^\r\n]+")) {
							const lineStr = line as string;
							if (lineStr.sub(1, 1) !== "#" && lineStr.sub(1, 4) === "http") {
								segmentUrls.push(lineStr);
							}
						}
						const chunks: string[] = [];
						for (let i = 0; i < segmentUrls.size(); i++) {
							setStatus(`DL ${i + 1}/${segmentUrls.size()}`);
							chunks.push(httpGetRaw(segmentUrls[i]));
						}
						writefile(filePath, chunks.join(""));
					}
					saveTrackMeta(track);
				}

				const coverAsset = track.coverAsset ?? loadOrDownloadCover(track.id, track.artworkUrl);

				const sound = soundRef.current;
				if (!sound) {
					throw "Sound missing";
				}
				sound.Stop();
				sound.SoundId = loadAsset(filePath);
				sound.TimePosition = 0;
				sound.Play();

				const savedTrack: TrackItem = { ...track, localPath: filePath, coverAsset };
				setCurrentTrack(savedTrack);
				setQueue((prev) => {
					const exists = prev.some((t) => t.id === savedTrack.id);
					if (exists) {
						return prev.map((t) => (t.id === savedTrack.id ? savedTrack : t));
					}
					return [savedTrack, ...prev];
				});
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
			if (queue.size() > 0) {
				playTrack(queue[0]);
			}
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

	function skipTrack(delta: number) {
		if (queue.size() === 0) {
			return;
		}
		if (!currentTrack) {
			playTrack(queue[0]);
			return;
		}
		const idx = queue.findIndex((t) => t.id === currentTrack.id);
		const nextIdx = isShuffled
			? math.random(0, queue.size() - 1)
			: (idx + delta + queue.size()) % queue.size();
		playTrack(queue[nextIdx]);
	}

	const progress = timeLen > 0 ? math.clamp(timePos / timeLen, 0, 1) : 0;
	const displayedList = browserTab === "queue" ? queue : searchResults.size() > 0 ? searchResults : queue;

	return (
		<>
			{/* Left: 3-card Modular Studio Deck */}
			<Canvas position={scale(0, 1)} anchor={new Vector2(0, 1)}>
				<uiscale Scale={scaleFactor} />

				{/* 1. Left Album Cover & Volume Tower */}
				<Card index={0} page={DashboardPage.Music} theme={theme} size={px(220, 440)} position={new UDim2(0, 0, 1, 0)}>
					<Canvas padding={{ top: 20, left: 20, right: 20, bottom: 20 }}>
						{/* Status pill */}
						<Canvas size={new UDim2(1, 0, 0, 22)}>
							<Fill
								color={isPlaying ? accent : theme.button.background}
								transparency={isPlaying ? 0.78 : 0.25}
								radius={11}
							/>
							<textlabel
								Text={status}
								Font="GothamBold"
								TextSize={11}
								TextColor3={theme.foreground}
								TextTruncate="AtEnd"
								Size={new UDim2(1, -16, 1, 0)}
								Position={px(8, 0)}
								BackgroundTransparency={1}
							/>
						</Canvas>

						{/* Album Cover */}
						<Canvas anchor={new Vector2(0.5, 0)} position={new UDim2(0.5, 0, 0, 36)} size={px(160, 160)}>
							{isPlaying && (
								<Glow
									radius={GlowRadius.Size146}
									size={new UDim2(1, 44, 1, 44)}
									position={px(-22, -18)}
									color={accent}
									transparency={0.5}
								/>
							)}
							<Fill
								color={theme.avatar.background}
								gradient={theme.avatar.gradient}
								transparency={0.65}
								radius={16}
							/>
							{currentTrack?.coverAsset !== undefined ? (
								<imagelabel
									Image={currentTrack.coverAsset}
									ScaleType="Crop"
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								>
									<uicorner CornerRadius={new UDim(0, 16)} />
								</imagelabel>
							) : (
								<imagelabel
									Image="rbxassetid://11461736010"
									ImageColor3={isPlaying ? accent : theme.foreground}
									ImageTransparency={isPlaying ? 0 : 0.4}
									Size={px(46, 46)}
									Position={scale(0.5, 0.5)}
									AnchorPoint={new Vector2(0.5, 0.5)}
									BackgroundTransparency={1}
								/>
							)}
							<Border color={theme.foreground} radius={16} transparency={0.82} />
						</Canvas>

						{/* 5-Bar Equalizer */}
						<Canvas anchor={new Vector2(0.5, 0)} position={new UDim2(0.5, 0, 0, 210)} size={px(76, 18)}>
							{[0, 1, 2, 3, 4].map((barIndex) => {
								const h = isPlaying
									? 0.35 + 0.65 * math.abs(math.sin(eqClock * (4 + barIndex * 0.9) + barIndex * 1.3))
									: 0.2;
								return (
									<frame
										Key={`eq-${barIndex}`}
										AnchorPoint={new Vector2(0, 1)}
										Position={new UDim2(0, barIndex * 16, 1, 0)}
										Size={new UDim2(0, 10, h, 0)}
										BackgroundColor3={isPlaying ? accent : theme.foreground}
										BackgroundTransparency={isPlaying ? 0.1 : 0.7}
										BorderSizePixel={0}
									>
										<uicorner CornerRadius={new UDim(1, 0)} />
									</frame>
								);
							})}
						</Canvas>

						{/* Track Title & Artist */}
						<textlabel
							Text={currentTrack ? currentTrack.title : "Nothing Playing"}
							Font="GothamBlack"
							TextSize={15}
							TextColor3={theme.foreground}
							TextTruncate="AtEnd"
							Position={px(0, 240)}
							Size={new UDim2(1, 0, 0, 22)}
							BackgroundTransparency={1}
						/>
						<textlabel
							Text={currentTrack ? currentTrack.artist : "Search a song"}
							Font="Gotham"
							TextSize={12}
							TextColor3={theme.foreground}
							TextTransparency={0.45}
							TextTruncate="AtEnd"
							Position={px(0, 264)}
							Size={new UDim2(1, 0, 0, 16)}
							BackgroundTransparency={1}
						/>

						{/* Volume slider */}
						<textlabel
							Text={`Volume  ${math.round(volume * 100)}%`}
							Font="GothamBold"
							TextSize={11}
							TextColor3={theme.foreground}
							TextTransparency={0.4}
							TextXAlignment="Left"
							Position={px(0, 330)}
							Size={new UDim2(1, 0, 0, 14)}
							BackgroundTransparency={1}
						/>
						<BrightSlider
							min={0}
							max={100}
							initialValue={50}
							size={new UDim2(1, 0, 0, 34)}
							position={px(0, 350)}
							radius={10}
							color={theme.slider.background}
							accentColor={accent}
							borderEnabled={theme.slider.outlined}
							borderColor={theme.slider.foreground}
							transparency={theme.slider.backgroundTransparency}
							indicatorTransparency={theme.slider.indicatorTransparency}
							onValueChanged={(val) => setVolume(val / 100)}
						/>
					</Canvas>
				</Card>

				{/* 2. Top-Right Transport & Scrubber Deck */}
				<Card
					index={1}
					page={DashboardPage.Music}
					theme={theme}
					size={px(380, 120)}
					position={new UDim2(0, 240, 1, -300 - 20)}
				>
					<Canvas padding={{ top: 16, left: 20, right: 20, bottom: 16 }}>
						{/* Clickable Progress Bar */}
						<frame
							Active
							Size={new UDim2(1, 0, 0, 16)}
							Position={px(0, 0)}
							BackgroundTransparency={1}
							Event={{
								InputBegan: (rbx, input) => {
									if (
										input.UserInputType === Enum.UserInputType.MouseButton1 &&
										soundRef.current &&
										soundRef.current.TimeLength > 0
									) {
										const alpha = math.clamp(
											(input.Position.X - rbx.AbsolutePosition.X) / rbx.AbsoluteSize.X,
											0,
											1,
										);
										soundRef.current.TimePosition = alpha * soundRef.current.TimeLength;
										setTimePos(soundRef.current.TimePosition);
									}
								},
							}}
						>
							<frame
								Size={new UDim2(1, 0, 0, 6)}
								Position={scale(0, 0.5)}
								AnchorPoint={new Vector2(0, 0.5)}
								BackgroundColor3={theme.button.background}
								BorderSizePixel={0}
							>
								<uicorner CornerRadius={new UDim(1, 0)} />
								<frame Size={scale(progress, 1)} BackgroundColor3={accent} BorderSizePixel={0}>
									<uicorner CornerRadius={new UDim(1, 0)} />
								</frame>
							</frame>
						</frame>

						<textlabel
							Text={formatSeconds(timePos)}
							Font="GothamBold"
							TextSize={11}
							TextColor3={theme.foreground}
							TextTransparency={0.45}
							TextXAlignment="Left"
							Position={px(0, 18)}
							Size={px(60, 14)}
							BackgroundTransparency={1}
						/>
						<textlabel
							Text={formatSeconds(timeLen)}
							Font="GothamBold"
							TextSize={11}
							TextColor3={theme.foreground}
							TextTransparency={0.45}
							TextXAlignment="Right"
							Position={new UDim2(1, -60, 0, 18)}
							Size={px(60, 14)}
							BackgroundTransparency={1}
						/>

						{/* Transport Row */}
						<Canvas position={px(0, 42)} size={new UDim2(1, 0, 0, 44)}>
							<BrightButton
								onActivate={() => setIsShuffled(!isShuffled)}
								size={px(54, 40)}
								position={px(0, 2)}
								radius={10}
								color={isShuffled ? theme.highlight.jumpHeight : theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text="SHF"
									Font="GothamBlack"
									TextSize={11}
									TextColor3={theme.foreground}
									TextTransparency={isShuffled ? 0 : 0.45}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
							<BrightButton
								onActivate={() => skipTrack(-1)}
								size={px(54, 40)}
								position={px(64, 2)}
								radius={10}
								color={theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text="<<"
									Font="GothamBlack"
									TextSize={14}
									TextColor3={theme.foreground}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
							<BrightButton
								onActivate={togglePlay}
								size={px(84, 44)}
								position={px(128, 0)}
								radius={14}
								color={isPlaying ? accent : theme.foreground}
								transparency={0}
							>
								<textlabel
									Text={isPlaying ? "PAUSE" : "PLAY"}
									Font="GothamBlack"
									TextSize={13}
									TextColor3={isPlaying ? theme.foreground : theme.background}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
							<BrightButton
								onActivate={() => skipTrack(1)}
								size={px(54, 40)}
								position={px(222, 2)}
								radius={10}
								color={theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text=">>"
									Font="GothamBlack"
									TextSize={14}
									TextColor3={theme.foreground}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
							<BrightButton
								onActivate={() => setIsLooped(!isLooped)}
								size={px(54, 40)}
								position={px(286, 2)}
								radius={10}
								color={isLooped ? accent : theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text="1X"
									Font="GothamBlack"
									TextSize={12}
									TextColor3={theme.foreground}
									TextTransparency={isLooped ? 0 : 0.45}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
						</Canvas>
					</Canvas>
				</Card>

				{/* 3. Bottom-Right SoundCloud Search & Saved Library */}
				<Card
					index={2}
					page={DashboardPage.Music}
					theme={theme}
					size={px(380, 300)}
					position={new UDim2(0, 240, 1, 0)}
				>
					<Canvas padding={{ top: 18, left: 20, right: 20, bottom: 18 }}>
						{/* Search + Tab switch */}
						<Canvas size={new UDim2(1, -138, 0, 38)}>
							<Fill
								color={theme.button.background}
								transparency={theme.button.backgroundTransparency}
								radius={10}
							/>
							{theme.button.outlined && (
								<Border color={theme.button.foreground} radius={10} transparency={0.8} />
							)}
							<textbox
								Text={query}
								PlaceholderText="Search SoundCloud..."
								PlaceholderColor3={theme.foreground}
								Font="GothamBold"
								TextSize={13}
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
							size={px(54, 38)}
							position={new UDim2(1, -130, 0, 0)}
							radius={10}
							color={accent}
							transparency={0}
						>
							<textlabel
								Text="Go"
								Font="GothamBlack"
								TextSize={13}
								TextColor3={theme.foreground}
								Size={scale(1, 1)}
								BackgroundTransparency={1}
							/>
						</BrightButton>
						<BrightButton
							onActivate={() => setBrowserTab(browserTab === "search" ? "queue" : "search")}
							size={px(68, 38)}
							position={new UDim2(1, -68, 0, 0)}
							radius={10}
							color={browserTab === "queue" ? theme.foreground : theme.button.background}
							borderEnabled={theme.button.outlined}
							borderColor={theme.button.foreground}
							transparency={theme.button.backgroundTransparency}
						>
							<textlabel
								Text={`Lib (${queue.size()})`}
								Font="GothamBold"
								TextSize={12}
								TextColor3={browserTab === "queue" ? theme.background : theme.foreground}
								Size={scale(1, 1)}
								BackgroundTransparency={1}
							/>
						</BrightButton>

						{/* Empty state */}
						{displayedList.size() === 0 && (
							<textlabel
								Text="Search any song above to download & play it."
								Font="Gotham"
								TextSize={13}
								TextColor3={theme.foreground}
								TextTransparency={0.45}
								TextWrapped
								TextXAlignment="Left"
								TextYAlignment="Top"
								Position={px(0, 56)}
								Size={new UDim2(1, 0, 0, 40)}
								BackgroundTransparency={1}
							/>
						)}

						{/* Track list */}
						<scrollingframe
							Position={px(0, 50)}
							Size={new UDim2(1, 0, 1, -50)}
							CanvasSize={px(0, displayedList.size() * (ENTRY_HEIGHT + ENTRY_PADDING))}
							BackgroundTransparency={1}
							BorderSizePixel={0}
							ScrollBarThickness={0}
							ScrollBarImageTransparency={1}
						>
							{displayedList.map((track, index) => {
								const isCurrent = currentTrack?.id === track.id;
								return (
									<BrightButton
										Key={track.id}
										onActivate={() => playTrack(track)}
										size={new UDim2(1, 0, 0, ENTRY_HEIGHT)}
										position={px(0, index * (ENTRY_HEIGHT + ENTRY_PADDING))}
										radius={10}
										color={isCurrent ? accent : theme.button.background}
										borderEnabled={theme.button.outlined}
										borderColor={theme.button.foreground}
										transparency={isCurrent ? 0.25 : theme.button.backgroundTransparency}
									>
										<textlabel
											Text={track.title}
											Font="GothamBold"
											TextSize={13}
											TextColor3={theme.foreground}
											TextXAlignment="Left"
											TextTruncate="AtEnd"
											Position={px(12, 6)}
											Size={new UDim2(1, -24, 0, 18)}
											BackgroundTransparency={1}
										/>
										<textlabel
											Text={`${track.artist} • ${track.durationText}`}
											Font="Gotham"
											TextSize={11}
											TextColor3={theme.foreground}
											TextTransparency={0.4}
											TextXAlignment="Left"
											TextTruncate="AtEnd"
											Position={px(12, 25)}
											Size={new UDim2(1, -24, 0, 16)}
											BackgroundTransparency={1}
										/>
									</BrightButton>
								);
							})}
						</scrollingframe>
					</Canvas>
				</Card>
			</Canvas>

			{/* Right Side: Synced Lyrics Card */}
			<Canvas position={scale(1, 1)} anchor={new Vector2(1, 1)}>
				<uiscale Scale={scaleFactor} />
				<Card
					index={3}
					page={DashboardPage.Music}
					theme={theme}
					size={px(326, 440)}
					position={scale(1, 1)}
					anchor={new Vector2(1, 1)}
				>
					<Canvas padding={{ top: 20, left: 22, right: 22, bottom: 20 }}>
						<textlabel
							Text="Lyrics"
							Font="GothamBlack"
							TextSize={20}
							TextColor3={theme.foreground}
							TextXAlignment="Left"
							TextYAlignment="Top"
							Size={px(120, 24)}
							BackgroundTransparency={1}
						/>
						<textlabel
							Text={lyricsStatus}
							Font="GothamBold"
							TextSize={11}
							TextColor3={theme.foreground}
							TextTransparency={0.45}
							TextXAlignment="Right"
							TextYAlignment="Center"
							Position={new UDim2(1, -120, 0, 2)}
							Size={px(120, 20)}
							BackgroundTransparency={1}
						/>

						{lyrics.size() === 0 ? (
							<textlabel
								Text={
									currentTrack
										? "No synced or plain lyrics found for this track."
										: "Play any song to load lyrics."
								}
								Font="Gotham"
								TextSize={13}
								TextColor3={theme.foreground}
								TextTransparency={0.45}
								TextWrapped
								TextXAlignment="Left"
								TextYAlignment="Top"
								Position={px(0, 44)}
								Size={new UDim2(1, 0, 0, 60)}
								BackgroundTransparency={1}
							/>
						) : (
							<scrollingframe
								Ref={lyricsScrollRef}
								Position={px(0, 40)}
								Size={new UDim2(1, 0, 1, -40)}
								CanvasSize={px(0, lyrics.size() * (LYRIC_HEIGHT + 4) + 20)}
								BackgroundTransparency={1}
								BorderSizePixel={0}
								ScrollBarThickness={0}
								ScrollBarImageTransparency={1}
							>
								{lyrics.map((line, index) => {
									const isCurrent = lyricsSynced && index === activeLyricIndex;
									return (
										<textlabel
											Key={`lyric-${index}`}
											Text={line.text}
											Font={isCurrent ? "GothamBlack" : "GothamBold"}
											TextSize={isCurrent ? 15 : 13}
											TextColor3={isCurrent ? accent : theme.foreground}
											TextTransparency={isCurrent ? 0 : lyricsSynced ? 0.55 : 0.15}
											TextWrapped
											TextXAlignment="Left"
											TextYAlignment="Center"
											Position={px(0, index * (LYRIC_HEIGHT + 4))}
											Size={new UDim2(1, 0, 0, LYRIC_HEIGHT)}
											BackgroundTransparency={1}
										/>
									);
								})}
							</scrollingframe>
						)}
					</Canvas>
				</Card>
			</Canvas>
		</>
	);
}

export default hooked(Music);
