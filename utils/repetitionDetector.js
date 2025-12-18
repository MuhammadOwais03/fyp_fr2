// src/utils/repetitionDetector.js
import { KNEE_UP_ANGLE, KNEE_DOWN_ANGLE, MIN_REP_TIME } from "../constants";

let repState = "DOWN";
let lastRepTime = 0;

export const detectRepetition = (thighPitch, shinPitch, onRepCounted) => {
  const kneeAngle = Math.abs(shinPitch - thighPitch);
  const now = Date.now();

  if (repState === "DOWN" && kneeAngle > KNEE_UP_ANGLE) {
    repState = "UP";
  } else if (
    repState === "UP" &&
    kneeAngle < KNEE_DOWN_ANGLE &&
    now - lastRepTime > MIN_REP_TIME
  ) {
    repState = "DOWN";
    lastRepTime = now;
    onRepCounted();
  }

  return kneeAngle;
};