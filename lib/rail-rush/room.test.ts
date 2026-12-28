import { expect, it, vi } from "vitest";
import { makeIdentity } from "./identity";

type Handler = (payload: unknown, from: { peerId: string }) => void;
const net = vi.hoisted(() => ({
  sent: [] as { action: string; payload: unknown; target: string }[],
  on: {} as Record<string, Handler>,
  join: (() => {}) as (p: { peerId: string }) => void,
  leave: (() => {}) as (p: { peerId: string }) => void,
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("@/lib/live-room", async (original) => ({
  ...(await original<typeof import("@/lib/live-room")>()),
  hushCloseNoise: () => {},
  myUid: () => "uid",
  watchRelays: () => () => {},
  synchronizeNewPeer: (send: () => void) => send(),
  loadSignaling: async () => ({
    joinRoom: () => ({
      makeAction: (action: string) => ({
        send: async (payload: unknown, { target }: { target: string }) => void net.sent.push({ action, payload, target }),
        onMessage: (handler: Handler) => void (net.on[action] = handler),
      }),
      getSelf: async () => ({ peerId: "me" }),
      onPeerJoin: (handler: typeof net.join) => void (net.join = handler),
      onPeerLeave: (handler: typeof net.leave) => void (net.leave = handler),
      leave: () => {},
    }),
  }),
}));

it("平板連著老師時不換人，就算對方的簽名也通過；老師斷線後才重新認", async () => {
  const { joinRoom, leaveRoom } = await import("./room");
  const teacher = await makeIdentity();
  await joinRoom(teacher.code, "小明", teacher.seal);
  const nonceFor = (peerId: string) => net.sent.findLast((m) => m.action === "who" && m.target === peerId)!.payload as string;
  const joinedTo = () => net.sent.filter((m) => m.action === "join").map((m) => m.target);
  const prove = async (peerId: string) => net.on.proof(await teacher.prove(nonceFor(peerId), peerId, "me"), { peerId });

  net.join({ peerId: "first" });
  net.join({ peerId: "second" });
  await prove("first");
  await vi.waitFor(() => expect(joinedTo()).toEqual(["first"]));
  await prove("second");
  await new Promise((done) => setTimeout(done, 100));
  expect(joinedTo()).toEqual(["first"]);

  net.leave({ peerId: "first" });
  net.join({ peerId: "first" });
  await prove("first");
  await vi.waitFor(() => expect(joinedTo()).toEqual(["first", "first"]));
  leaveRoom();
});
