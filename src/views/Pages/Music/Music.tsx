import Roact from "@rbxts/roact";
import { hooked, useEffect, useMutable, useState } from "@rbxts/roact-hooked";
import { HttpService, RunService, SoundService } from "@rbxts/services";
import Border from "components/Border";
import BrightButton from "components/BrightButton";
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
const VOLUME_STEPS = [0.25, 0.5, 0.75, 1, 0];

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

interface TrackItem {
	id: string;
	title: string;
	artist: string;
	durationMs: number;
	durationText: string;
	transcoding?: SoundCloudTranscoding;
	trackAuth?: string;
	localPath?: string;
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

function scanLocalTracks(): TrackItem[] {
	if (!listfiles || !isfolder(MUSIC_FOLDER)) {
		return [];
	}
	const found: TrackItem[] = [];
	const [ok, files] = pcall(() => listfiles!(MUSIC_FOLDER));
	if (!ok || !typeIs(files, "table")) {
		return [];
	}
	for (const filePath of files as string[]) {
		if (filePath.sub(-4).lower() === ".mp3") {
			const [name] = string.match(filePath, "([^/\\]+)%.mp3$");
			const label = typeIs(name, "string") ? name : filePath;
			found.push({
				id: `local-${label}`,
				title: `Track ${label}`,
				artist: "Downloaded (.mp3)",
				durationMs: 0,
				durationText: "Local",
				localPath: filePath,
			});
		}
	}
	return found;
}

function Music() {
	const scaleFactor = useScale();
	const theme = useTheme("home").profile;
	const accent = theme.highlight.flight;

	const [browserTab, setBrowserTab] = useState<"library" | "queue">("library");
	const [query, setQuery] = useState("");
	const [searchResults, setSearchResults] = useState<TrackItem[]>([]);
	const [queue, setQueue] = useState<TrackItem[]>(() => scanLocalTracks());
	const [currentTrack, setCurrentTrack] = useState<TrackItem | undefined>(undefined);
	const [status, setStatus] = useState("Search SoundCloud in Library");
	const [isPlaying, setIsPlaying] = useState(false);
	const [isLooped, setIsLooped] = useState(false);
	const [isShuffled, setIsShuffled] = useState(false);
	const [volumeIndex, setVolumeIndex] = useState(1); // 0.5
	const [timePos, setTimePos] = useState(0);
	const [timeLen, setTimeLen] = useState(0);

	const soundRef = useMutable<Sound | undefined>(undefined);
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

	const volume = VOLUME_STEPS[volumeIndex];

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

		const heartbeat = RunService.Heartbeat.Connect(() => {
			if (sound.IsPlaying) {
				setTimePos(sound.TimePosition);
				setTimeLen(sound.TimeLength);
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
		if (q === "") {
			setSearchResults([]);
			return;
		}
		if (busyRef.current) {
			return;
		}
		busyRef.current = true;
		setStatus("Searching SoundCloud...");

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
							transcoding: mp3,
							trackAuth: item.track_authorization ?? "",
						});
					}
				}
				setSearchResults(found);
				setStatus(found.size() > 0 ? `Found ${found.size()} playable tracks` : "No MP3 tracks found");
			});
			if (!ok) {
				setStatus(`Search error: ${tostring(err)}`);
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
			setStatus("Executor missing writefile/getcustomasset");
			return;
		}

		busyRef.current = true;
		ensureMusicFolder();
		const filePath = track.localPath ?? `${MUSIC_FOLDER}/${track.id}.mp3`;

		task.spawn(() => {
			const [ok, err] = pcall(() => {
				if (!isfile(filePath)) {
					if (!track.transcoding) {
						throw "No stream available";
					}
					setStatus("Resolving stream...");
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
						setStatus("Downloading MP3...");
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
				sound.TimePosition = 0;
				sound.Play();

				const savedTrack: TrackItem = { ...track, localPath: filePath };
				setCurrentTrack(savedTrack);
				setQueue((prev) => (prev.some((t) => t.id === savedTrack.id) ? prev : [savedTrack, ...prev]));
				setIsPlaying(true);
				setStatus(track.artist);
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
		} else {
			sound.Resume();
			setIsPlaying(true);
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
			{/* Left: Main Player Card */}
			<Canvas position={scale(0, 1)} anchor={new Vector2(0, 1)}>
				<uiscale Scale={scaleFactor} />
				<Card index={0} page={DashboardPage.Music} theme={theme} size={px(460, 310)} position={new UDim2(0, 0, 1, 0)}>
					<Canvas padding={{ top: 22, left: 22, right: 22, bottom: 22 }}>
						{/* Top section: Artwork + Info/Controls */}
						<Canvas size={new UDim2(1, 0, 0, 168)}>
							{/* Album art / vinyl */}
							<Canvas size={px(164, 164)} position={px(0, 0)}>
								<Fill
									color={theme.avatar.background}
									gradient={theme.avatar.gradient}
									transparency={0.85}
									radius={16}
								/>
								<Border color={theme.foreground} radius={16} transparency={0.85} />
								<Canvas anchor={new Vector2(0.5, 0.5)} position={scale(0.5, 0.5)} size={px(88, 88)}>
									<Fill color={theme.button.background} transparency={0.15} radius="circular" />
									<Border color={theme.foreground} radius="circular" transparency={0.85} />
									<imagelabel
										Image="rbxassetid://11461736010"
										ImageColor3={isPlaying ? accent : theme.foreground}
										ImageTransparency={isPlaying ? 0 : 0.45}
										Size={px(38, 38)}
										Position={scale(0.5, 0.5)}
										AnchorPoint={new Vector2(0.5, 0.5)}
										BackgroundTransparency={1}
									/>
								</Canvas>
							</Canvas>

							{/* Track title, scrubber & transport */}
							<Canvas position={px(184, 4)} size={new UDim2(1, -184, 0, 160)}>
								<textlabel
									Text={currentTrack ? currentTrack.title : "No songs playing"}
									Font="GothamBlack"
									TextSize={19}
									TextColor3={theme.foreground}
									TextXAlignment="Left"
									TextYAlignment="Top"
									TextTruncate="AtEnd"
									Size={new UDim2(1, 0, 0, 24)}
									BackgroundTransparency={1}
								/>
								<textlabel
									Text={status}
									Font="Gotham"
									TextSize={13}
									TextColor3={theme.foreground}
									TextTransparency={0.45}
									TextXAlignment="Left"
									TextYAlignment="Top"
									TextTruncate="AtEnd"
									Position={px(0, 26)}
									Size={new UDim2(1, 0, 0, 18)}
									BackgroundTransparency={1}
								/>

								{/* Clickable progress bar */}
								<frame
									Active
									Size={new UDim2(1, 0, 0, 14)}
									Position={px(0, 58)}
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
										Size={new UDim2(1, 0, 0, 5)}
										Position={scale(0, 0.5)}
										AnchorPoint={new Vector2(0, 0.5)}
										BackgroundColor3={theme.button.background}
										BorderSizePixel={0}
									>
										<uicorner CornerRadius={new UDim(1, 0)} />
										<frame
											Size={scale(progress, 1)}
											BackgroundColor3={accent}
											BorderSizePixel={0}
										>
											<uicorner CornerRadius={new UDim(1, 0)} />
										</frame>
									</frame>
								</frame>

								<textlabel
									Text={formatSeconds(timePos)}
									Font="Gotham"
									TextSize={11}
									TextColor3={theme.foreground}
									TextTransparency={0.5}
									TextXAlignment="Left"
									Position={px(0, 74)}
									Size={px(60, 14)}
									BackgroundTransparency={1}
								/>
								<textlabel
									Text={formatSeconds(timeLen)}
									Font="Gotham"
									TextSize={11}
									TextColor3={theme.foreground}
									TextTransparency={0.5}
									TextXAlignment="Right"
									Position={new UDim2(1, -60, 0, 74)}
									Size={px(60, 14)}
									BackgroundTransparency={1}
								/>

								{/* Transport buttons */}
								<Canvas position={px(0, 106)} size={new UDim2(1, 0, 0, 44)}>
									<BrightButton
										onActivate={() => skipTrack(-1)}
										size={px(46, 40)}
										position={px(0, 2)}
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
										size={px(66, 44)}
										position={px(56, 0)}
										radius={12}
										color={isPlaying ? accent : theme.foreground}
										transparency={0}
									>
										<textlabel
											Text={isPlaying ? "||" : ">"}
											Font="GothamBlack"
											TextSize={16}
											TextColor3={isPlaying ? theme.foreground : theme.background}
											Size={scale(1, 1)}
											BackgroundTransparency={1}
										/>
									</BrightButton>
									<BrightButton
										onActivate={() => skipTrack(1)}
										size={px(46, 40)}
										position={px(132, 2)}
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
										size={px(46, 40)}
										position={px(186, 2)}
										radius={10}
										color={isLooped ? theme.highlight.jumpHeight : theme.button.background}
										borderEnabled={theme.button.outlined}
										borderColor={theme.button.foreground}
										transparency={theme.button.backgroundTransparency}
									>
										<textlabel
											Text="1x"
											Font="GothamBlack"
											TextSize={13}
											TextColor3={theme.foreground}
											TextTransparency={isLooped ? 0 : 0.45}
											Size={scale(1, 1)}
											BackgroundTransparency={1}
										/>
									</BrightButton>
								</Canvas>
							</Canvas>
						</Canvas>

						{/* Bottom 3 quick tiles */}
						<Canvas position={new UDim2(0, 0, 1, -74)} size={new UDim2(1, 0, 0, 74)}>
							<QuickTile
								title="Shuffle"
								subtitle={isShuffled ? "On" : "Off"}
								accentColor={isShuffled ? accent : theme.button.background}
								active={isShuffled}
								position={px(0, 0)}
								onActivate={() => setIsShuffled(!isShuffled)}
							/>
							<QuickTile
								title="Library"
								subtitle={`${queue.size()} songs`}
								accentColor={theme.highlight.jumpHeight}
								active={browserTab === "library"}
								position={px(143, 0)}
								onActivate={() => setBrowserTab("library")}
							/>
							<QuickTile
								title="Volume"
								subtitle={`${math.round(volume * 100)}%`}
								accentColor={theme.highlight.walkSpeed}
								active={volume > 0}
								position={px(286, 0)}
								onActivate={() => setVolumeIndex((volumeIndex + 1) % VOLUME_STEPS.size())}
							/>
						</Canvas>
					</Canvas>
				</Card>
			</Canvas>

			{/* Right: Library & SoundCloud Search Card */}
			<Canvas position={scale(1, 1)} anchor={new Vector2(1, 1)}>
				<uiscale Scale={scaleFactor} />
				<Card
					index={1}
					page={DashboardPage.Music}
					theme={theme}
					size={px(360, 416)}
					position={scale(1, 1)}
					anchor={new Vector2(1, 1)}
				>
					<Canvas padding={{ top: 20, left: 20, right: 20, bottom: 20 }}>
						{/* Pill tabs */}
						<Canvas size={new UDim2(1, 0, 0, 34)}>
							<BrightButton
								onActivate={() => setBrowserTab("library")}
								size={px(154, 34)}
								position={px(0, 0)}
								radius={17}
								color={browserTab === "library" ? theme.foreground : theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text="Library & Search"
									Font="GothamBold"
									TextSize={13}
									TextColor3={browserTab === "library" ? theme.background : theme.foreground}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
							<BrightButton
								onActivate={() => setBrowserTab("queue")}
								size={px(154, 34)}
								position={px(166, 0)}
								radius={17}
								color={browserTab === "queue" ? theme.foreground : theme.button.background}
								borderEnabled={theme.button.outlined}
								borderColor={theme.button.foreground}
								transparency={theme.button.backgroundTransparency}
							>
								<textlabel
									Text={`Up Next (${queue.size()})`}
									Font="GothamBold"
									TextSize={13}
									TextColor3={browserTab === "queue" ? theme.background : theme.foreground}
									Size={scale(1, 1)}
									BackgroundTransparency={1}
								/>
							</BrightButton>
						</Canvas>

						{/* Search bar (Library tab) */}
						{browserTab === "library" && (
							<>
								<Canvas position={px(0, 48)} size={new UDim2(1, -64, 0, 38)}>
									<Fill
										color={theme.button.background}
										transparency={theme.button.backgroundTransparency}
										radius="circular"
									/>
									{theme.button.outlined && (
										<Border color={theme.button.foreground} radius="circular" transparency={0.8} />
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
										Size={new UDim2(1, -24, 1, 0)}
										Position={px(12, 0)}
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
									size={px(56, 38)}
									position={new UDim2(1, -56, 0, 48)}
									radius={19}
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
							</>
						)}

						{/* Empty state */}
						{displayedList.size() === 0 && (
							<textlabel
								Text="Search SoundCloud above, or drop .mp3 files into _orca/music."
								Font="Gotham"
								TextSize={13}
								TextColor3={theme.foreground}
								TextTransparency={0.45}
								TextWrapped
								TextXAlignment="Left"
								TextYAlignment="Top"
								Position={px(0, browserTab === "library" ? 104 : 52)}
								Size={new UDim2(1, 0, 0, 60)}
								BackgroundTransparency={1}
							/>
						)}

						{/* Track list */}
						<scrollingframe
							Position={px(0, browserTab === "library" ? 98 : 48)}
							Size={new UDim2(1, 0, 1, browserTab === "library" ? -98 : -48)}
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
											Position={px(12, 7)}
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
											Position={px(12, 26)}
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
		</>
	);
}

function QuickTileComponent(props: {
	title: string;
	subtitle: string;
	accentColor: Color3;
	active: boolean;
	position: UDim2;
	onActivate: () => void;
}) {
	const theme = useTheme("home").profile;

	return (
		<BrightButton
			onActivate={props.onActivate}
			size={px(130, 74)}
			position={props.position}
			radius={12}
			color={props.active ? props.accentColor : theme.button.background}
			borderEnabled={theme.button.outlined}
			borderColor={theme.button.foreground}
			transparency={props.active ? 0.78 : theme.button.backgroundTransparency}
		>
			<textlabel
				Text={props.title}
				Font="GothamBlack"
				TextSize={14}
				TextColor3={theme.foreground}
				TextXAlignment="Left"
				Position={px(14, 14)}
				Size={px(102, 18)}
				BackgroundTransparency={1}
			/>
			<textlabel
				Text={props.subtitle}
				Font="Gotham"
				TextSize={12}
				TextColor3={theme.foreground}
				TextTransparency={0.4}
				TextXAlignment="Left"
				Position={px(14, 38)}
				Size={px(102, 16)}
				BackgroundTransparency={1}
			/>
		</BrightButton>
	);
}

const QuickTile = hooked(QuickTileComponent);

export default hooked(Music);
