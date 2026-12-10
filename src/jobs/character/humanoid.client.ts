import { Players, RunService } from "@rbxts/services";
import { getStore, onJobChange } from "jobs/helpers/job-store";
import { JobWithValue } from "store/models/jobs.model";

const JUMP_POWER_CONSTANT = 349.24;

const player = Players.LocalPlayer;
const defaults = {
	jumpHeight: 7.2,
};

async function main() {
	const store = await getStore();

	let humanoid = player.Character?.FindFirstChildWhichIsA("Humanoid");
	let rootPart = player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;

	// References to the Humanoid state in the Rodux store.
	const state = store.getState();
	let walkSpeedJob = state.jobs.walkSpeed;
	let jumpHeightJob = state.jobs.jumpHeight;

	await onJobChange("walkSpeed", (job) => {
		walkSpeedJob = job;
	});

	await onJobChange("jumpHeight", (job) => {
		if (job.active && !jumpHeightJob.active) {
			setDefaultJumpHeight(humanoid);
		}
		jumpHeightJob = job;
		updateJumpHeight(humanoid, jumpHeightJob);
	});

	RunService.Heartbeat.Connect((deltaTime) => {
		if (!walkSpeedJob.active) {
			return;
		}
		const character = player.Character;
		if (!character) {
			return;
		}
		const activeHumanoid = humanoid?.Parent === character ? humanoid : character.FindFirstChildWhichIsA("Humanoid");
		const activeRoot =
			rootPart?.Parent === character
				? rootPart
				: ((character.FindFirstChild("HumanoidRootPart") as BasePart | undefined) ?? character.PrimaryPart);
		if (!activeHumanoid || !activeRoot) {
			return;
		}
		humanoid = activeHumanoid;
		rootPart = activeRoot;

		const moveDir = activeHumanoid.MoveDirection;
		if (moveDir.Magnitude > 0) {
			const extraSpeed = math.max(0, walkSpeedJob.value - activeHumanoid.WalkSpeed);
			if (extraSpeed > 0) {
				activeRoot.CFrame = activeRoot.CFrame.add(moveDir.Unit.mul(extraSpeed * deltaTime));
			}
		}
	});

	player.CharacterAdded.Connect((character) => {
		const newHumanoid = character.WaitForChild("Humanoid", 5);
		const newRoot = character.WaitForChild("HumanoidRootPart", 5);
		if (newRoot && newRoot.IsA("BasePart")) {
			rootPart = newRoot;
		}
		if (newHumanoid && newHumanoid.IsA("Humanoid")) {
			humanoid = newHumanoid;

			setDefaultJumpHeight(newHumanoid);

			if (jumpHeightJob.active) {
				updateJumpHeight(newHumanoid, jumpHeightJob);
			}
		}
	});

	setDefaultJumpHeight(humanoid);
}

function setDefaultJumpHeight(humanoid: Humanoid | undefined) {
	if (humanoid) {
		defaults.jumpHeight = humanoid.JumpHeight;
	}
}

function updateJumpHeight(humanoid: Humanoid | undefined, jumpHeightJob: JobWithValue<number>) {
	if (!humanoid) {
		return;
	}
	if (jumpHeightJob.active) {
		humanoid.JumpHeight = jumpHeightJob.value;
		if (humanoid.UseJumpPower) {
			humanoid.JumpPower = math.sqrt(JUMP_POWER_CONSTANT * jumpHeightJob.value);
		}
	} else {
		humanoid.JumpHeight = defaults.jumpHeight;
		if (humanoid.UseJumpPower) {
			humanoid.JumpPower = math.sqrt(JUMP_POWER_CONSTANT * defaults.jumpHeight);
		}
	}
}

main().catch((err) => {
	warn(`[humanoid-worker] ${err}`);
});
