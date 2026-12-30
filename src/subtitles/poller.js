import { subtitlesState } from "./state.js";
import { getSubtitlePollIntervalMs } from "./timeline.js";

let poll;

function setSubtitlePollHandler(handler) {
  poll = handler;
}

function requestSubtitlePoll() {
  poll();
}

function restartSubtitlePoller() {
  if (subtitlesState.subtitlePollTimer) {
    clearInterval(subtitlesState.subtitlePollTimer);
  }
  subtitlesState.subtitlePollTimer = setInterval(poll, getSubtitlePollIntervalMs());
}

export { requestSubtitlePoll, restartSubtitlePoller, setSubtitlePollHandler };
