import { test } from "node:test";
import assert from "node:assert/strict";
import { cameraTransform, dampCamera, getTourFrame, TOUR_TRANSITION_START } from "../src/components/project/cinematic-motion";

test("incoming camera position and velocity continue across every scene boundary, including the loop", () => {
  const epsilon = 1e-7;
  for (const count of [2, 3, 4]) {
    for (let boundary = 1; boundary <= count; boundary++) {
      const before = getTourFrame(boundary - epsilon, count);
      const at = getTourFrame(boundary, count);
      const after = getTourFrame(boundary + epsilon, count);
      assert.equal(before.next, at.current);
      assert.ok(Math.abs(before.nextTravel - at.currentTravel) < epsilon);
      assert.ok(Math.abs((at.currentTravel - before.nextTravel) - (after.currentTravel - at.currentTravel)) < epsilon / 10);
      assert.ok(Math.abs(before.blend - 1) < epsilon);
      assert.equal(at.blend, 0);
      assert.equal(cameraTransform(at.currentTravel, at.current), cameraTransform(getTourFrame(boundary % count, count).currentTravel, at.current));
    }
  }
});

test("crossfade starts and ends gently and never leaves opacity outside its valid range", () => {
  assert.equal(getTourFrame(TOUR_TRANSITION_START, 4).blend, 0);
  assert.ok(getTourFrame(TOUR_TRANSITION_START + .0001, 4).blend < 1e-8);
  assert.ok(1 - getTourFrame(.9999, 4).blend < 1e-8);
  let previous = 0;
  for (let i = 0; i < 1000; i++) {
    const { blend } = getTourFrame(i / 1000, 4);
    assert.ok(blend >= previous && blend >= 0 && blend <= 1);
    previous = blend;
  }
});

test("camera damping takes the same path at 30, 60 and 120 frames per second", () => {
  const positions = [30, 60, 120].map(fps => {
    let position = 0;
    for (let frame = 0; frame < fps; frame++) position = dampCamera(position, 1, 1 / fps);
    return position;
  });
  assert.ok(Math.max(...positions) - Math.min(...positions) < 1e-12);
  assert.ok(positions[0] > .98 && positions[0] < 1);
});

test("a single photograph never dissolves into itself", () => {
  for (const position of [0, .8, 1, 19.99]) {
    const frame = getTourFrame(position, 1);
    assert.equal(frame.current, 0);
    assert.equal(frame.blend, 0);
  }
});
