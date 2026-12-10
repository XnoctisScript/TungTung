import { Players } from "@rbxts/services";
import { getSelectedPlayer } from "jobs/helpers/get-selected-player";
import { getStore, onJobChange } from "jobs/helpers/job-store";
import { setJobActive } from "store/actions/jobs.action";

let activeHighlight: Highlight | undefined;
let respawnConn: RBXScriptConnection | undefined;
let leavingConn: RBXScriptConnection | undefined;

function clearHighlight() {
	if (respawnConn) {
		respawnConn.Disconnect();
		respawnConn = undefined;
	}
	if (leavingConn) {
		leavingConn.Disconnect();
		leavingConn = undefined;
	}
	if (activeHighlight) {
		activeHighlight.Destroy();
		activeHighlight = undefined;
	}
}

function attachHighlight(character: Model) {
	if (activeHighlight) {
		activeHighlight.Destroy();
	}
	const highlight = new Instance("Highlight");
	highlight.Name = "TungTungESP";
	highlight.Adornee = character;
	highlight.DepthMode = Enum.HighlightDepthMode.AlwaysOnTop;
	highlight.FillColor = Color3.fromRGB(168, 85, 247);
	highlight.OutlineColor = Color3.fromRGB(255, 255, 255);
	highlight.FillTransparency = 0.5;
	highlight.OutlineTransparency = 0;
	highlight.Parent = character;
	activeHighlight = highlight;
}

async function main() {
	const store = await getStore();
	const selectedPlayer = await getSelectedPlayer();

	await onJobChange("kill", (job) => {
		clearHighlight();
		if (!job.active) {
			return;
		}
		const target = selectedPlayer.current;
		if (!target) {
			store.dispatch(setJobActive("kill", false));
			return;
		}
		if (target.Character) {
			attachHighlight(target.Character);
		}
		respawnConn = target.CharacterAdded.Connect((char) => {
			attachHighlight(char);
		});
		leavingConn = Players.PlayerRemoving.Connect((p) => {
			if (p === target) {
				clearHighlight();
				store.dispatch(setJobActive("kill", false));
			}
		});
	});
}

main().catch((err) => {
	warn(`[esp-worker] ${err}`);
});
