import { core, mpv } from "./api.js";
import { options } from "./options.js";
import { subtitlesState } from "../subtitles/state.js";

function getSentenceSettings() {
  return { ...options.sentenceSettingsCache };
}

function clearSentenceAutoResume(resetPauseState = true) {
  if (subtitlesState.sentenceResumeTimer) {
    clearTimeout(subtitlesState.sentenceResumeTimer);
    subtitlesState.sentenceResumeTimer = null;
  }
  if (resetPauseState) {
    subtitlesState.sentencePausedByPlugin = false;
  }
}

function handleSentencePause(index) {
  if (!options.sentenceMode) return;
  if (index === subtitlesState.lastPausedSentenceIndex) return;
  subtitlesState.lastPausedSentenceIndex = index;
  subtitlesState.sentencePauseToken += 1;
  const token = subtitlesState.sentencePauseToken;
  subtitlesState.sentencePausedByPlugin = true;
  core.pause();
  const settings = getSentenceSettings();
  if (!settings.autoResume) return;
  clearSentenceAutoResume(false);
  const delayMs = Math.max(0, settings.delay * 1e3);
  subtitlesState.sentenceResumeTimer = setTimeout(() => {
    if (!options.polyscriptEnabled || token !== subtitlesState.sentencePauseToken) return;
    if (!options.sentenceMode) return;
    if (!subtitlesState.sentencePausedByPlugin) return;
    if (!mpv.getFlag("pause")) {
      subtitlesState.sentencePausedByPlugin = false;
      return;
    }
    core.resume?.call(core);
    subtitlesState.sentencePausedByPlugin = false;
  }, delayMs);
}

export { clearSentenceAutoResume, handleSentencePause };
