import { GroupMotor, Spring } from "@rbxts/flipper";
import { Players, RunService, UserInputService, Workspace } from "@rbxts/services";
import { onJobChange } from "jobs/helpers/job-store";

const player = Players.LocalPlayer;
const moveDirection = {
	forward: new Vector3(),
	backward: new Vector3(),
	left: new Vector3(),
	right: new Vector3(),
	up: new Vector3(),
	down: new Vector3(),
};

// Whether the player is currently flying, the speed in studs per second, and
// the movement direction.
let enabled = false;
let speed = 16;

// The root part, humanoid, and current CFrame. Undefined when there is no character.
let humanoidRoot: BasePart | undefined;
let humanoid: Humanoid | undefined;
let walkTrack: AnimationTrack | undefined;
let coordinate: CFrame | undefined;
let coordinateSpring = new GroupMotor([0, 0, 0], false);

function loadWalkTrack(character?: Model) {
	if (walkTrack) {
		pcall(() => walkTrack!.Stop(0.1));
		walkTrack = undefined;
	}
	if (!character || !humanoid) {
		return;
	}
	const animate = character.FindFirstChild("Animate");
	const runFolder = animate?.FindFirstChild("run") ?? animate?.FindFirstChild("walk");
	let anim = runFolder?.FindFirstChildOfClass("Animation");
	if (!anim) {
		const fallback = new Instance("Animation");
		fallback.AnimationId =
			humanoid.RigType === Enum.HumanoidRigType.R15 ? "rbxassetid://913376220" : "rbxassetid://180426354";
		anim = fallback;
	}
	const animator = humanoid.FindFirstChildOfClass("Animator") ?? humanoid;
	const [ok, track] = pcall(() => (animator as Animator).LoadAnimation(anim!));
	if (ok && typeIs(track, "Instance") && track.IsA("AnimationTrack")) {
		track.Priority = Enum.AnimationPriority.Action;
		track.Looped = true;
		walkTrack = track;
	}
}

function updateWalkAnimation(moving: boolean) {
	if (moving && !walkTrack) {
		loadWalkTrack(player.Character);
	}
	if (!walkTrack) {
		return;
	}
	if (moving) {
		if (!walkTrack.IsPlaying) {
			walkTrack.Play(0.15, 1, 1);
		}
	} else if (walkTrack.IsPlaying) {
		walkTrack.Stop(0.15);
	}
}

function getUprightCFrame(pos: Vector3): CFrame {
	const look = Workspace.CurrentCamera!.CFrame.LookVector;
	const flatLook = new Vector3(look.X, 0, look.Z);
	if (flatLook.Magnitude > 0.001) {
		return CFrame.lookAt(pos, pos.add(flatLook.Unit));
	}
	return new CFrame(pos);
}

function setGroundedState(active: boolean) {
	if (!humanoid) {
		return;
	}
	humanoid.SetStateEnabled(Enum.HumanoidStateType.Freefall, !active);
	if (active && humanoid.GetState() !== Enum.HumanoidStateType.Running) {
		humanoid.ChangeState(Enum.HumanoidStateType.Running);
	}
}

async function main() {
	await onJobChange("flight", (job) => {
		enabled = job.active;
		speed = job.value;
		if (enabled) {
			resetCoordinate();
			resetSpring();
			setGroundedState(true);
		} else {
			updateWalkAnimation(false);
			setGroundedState(false);
		}
	});

	UserInputService.InputBegan.Connect((input, gameProcessed) => {
		if (gameProcessed) {
			return;
		}
		updateDirection(input.KeyCode, true);
	});

	UserInputService.InputEnded.Connect((input) => {
		updateDirection(input.KeyCode, false);
	});

	RunService.Heartbeat.Connect((deltaTime) => {
		if (enabled && humanoidRoot && coordinate) {
			updateCoordinate(deltaTime);
			coordinateSpring.setGoal([new Spring(coordinate.X), new Spring(coordinate.Y), new Spring(coordinate.Z)]);
			coordinateSpring.step(deltaTime);

			const [x, y, z] = coordinateSpring.getValue();
			humanoidRoot.AssemblyLinearVelocity = new Vector3();
			humanoidRoot.AssemblyAngularVelocity = new Vector3();
			humanoidRoot.CFrame = getUprightCFrame(new Vector3(x, y, z));
			setGroundedState(true);
			updateWalkAnimation(getUnitDirection().Magnitude > 0);
		}
	});

	// Update root part CFrame upright with the Camera's horizontal direction.
	RunService.RenderStepped.Connect(() => {
		if (enabled && humanoidRoot && coordinate) {
			humanoidRoot.CFrame = getUprightCFrame(humanoidRoot.CFrame.Position);
		}
	});

	player.CharacterAdded.Connect((character) => {
		const newHumanoidRoot = character.WaitForChild("HumanoidRootPart", 5);
		const newHumanoid = character.FindFirstChildOfClass("Humanoid") ?? character.WaitForChild("Humanoid", 5);
		if (newHumanoidRoot && newHumanoidRoot.IsA("BasePart")) {
			humanoidRoot = newHumanoidRoot;
		}
		if (newHumanoid && newHumanoid.IsA("Humanoid")) {
			humanoid = newHumanoid;
			loadWalkTrack(character);
		}
		resetCoordinate();
		resetSpring();
		setGroundedState(enabled);
	});

	const currentHumanoidRoot = player.Character?.FindFirstChild("HumanoidRootPart");
	const currentHumanoid = player.Character?.FindFirstChildOfClass("Humanoid");
	if (currentHumanoidRoot && currentHumanoidRoot.IsA("BasePart")) {
		humanoidRoot = currentHumanoidRoot;
		resetCoordinate();
	}
	if (currentHumanoid) {
		humanoid = currentHumanoid;
		loadWalkTrack(player.Character);
		setGroundedState(enabled);
	}
}

function getUnitDirection() {
	let sum = new Vector3();
	for (const [, v3] of pairs(moveDirection)) {
		sum = sum.add(v3);
	}
	return sum.Magnitude > 0 ? sum.Unit : sum;
}

function resetCoordinate() {
	if (!humanoidRoot) {
		return;
	}
	const { XVector, YVector, ZVector } = Workspace.CurrentCamera!.CFrame;
	coordinate = CFrame.fromMatrix(humanoidRoot.Position, XVector, YVector, ZVector);
}

function resetSpring() {
	if (!coordinate) {
		return;
	}
	coordinateSpring = new GroupMotor([coordinate.X, coordinate.Y, coordinate.Z], false);
}

function updateCoordinate(deltaTime: number) {
	if (!coordinate) {
		return;
	}

	const { XVector, YVector, ZVector } = Workspace.CurrentCamera!.CFrame;
	const direction = getUnitDirection();

	if (direction.Magnitude > 0) {
		const { X, Y, Z } = direction.mul(speed * deltaTime);
		coordinate = CFrame.fromMatrix(coordinate.Position, XVector, YVector, ZVector).mul(new CFrame(X, Y, Z));
	} else {
		coordinate = CFrame.fromMatrix(coordinate.Position, XVector, YVector, ZVector);
	}
}

function updateDirection(code: Enum.KeyCode, begin: boolean) {
	switch (code) {
		case Enum.KeyCode.W:
			moveDirection.forward = begin ? new Vector3(0, 0, -1) : new Vector3();
			break;
		case Enum.KeyCode.S:
			moveDirection.backward = begin ? new Vector3(0, 0, 1) : new Vector3();
			break;
		case Enum.KeyCode.A:
			moveDirection.left = begin ? new Vector3(-1, 0, 0) : new Vector3();
			break;
		case Enum.KeyCode.D:
			moveDirection.right = begin ? new Vector3(1, 0, 0) : new Vector3();
			break;
		case Enum.KeyCode.Q:
			moveDirection.up = begin ? new Vector3(0, -1, 0) : new Vector3();
			break;
		case Enum.KeyCode.E:
			moveDirection.down = begin ? new Vector3(0, 1, 0) : new Vector3();
			break;
	}
}

main().catch((err) => {
	warn(`[flight-worker] ${err}`);
});
