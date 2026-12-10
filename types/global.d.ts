declare const VERSION: string;

declare const queue_on_teleport: ((script: string) => void) | undefined;

declare const gethui: (() => BasePlayerGui) | undefined;

declare const protect_gui: ((object: ScreenGui) => void) | undefined;

declare const getgenv: (() => Record<string, unknown>) | undefined;

declare const makefolder: ((path: string) => void) | undefined;
declare function isfolder(path: string): boolean;
declare function isfile(path: string): boolean;
declare const listfiles: ((path: string) => string[]) | undefined;
declare const readfile: ((path: string) => string) | undefined;
declare const writefile: ((path: string, content: string) => void) | undefined;
declare const getcustomasset: ((path: string) => string) | undefined;
declare const getsynasset: ((path: string) => string) | undefined;

declare function loadstring(chunk: string, chunkname?: string): LuaTuple<[(() => unknown) | undefined, string | undefined]>;

declare const request: ((options: RequestAsyncRequest) => RequestAsyncResponse) | undefined;

declare namespace syn {
	function queue_on_teleport(script: string): void;
	function protect_gui(object: ScreenGui): void;
	function request(options: RequestAsyncRequest): RequestAsyncResponse;
}

interface Services {
	CoreGui: BasePlayerGui;
}

interface DataModel {
	HttpGetAsync(url: string, requestType?: Enum.HttpRequestType): string;
	HttpPostAsync(url: string, data: string, contentType?: string, requestType?: Enum.HttpRequestType): string;
}
