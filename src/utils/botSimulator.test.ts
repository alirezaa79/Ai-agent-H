import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROJECT_CONFIG } from '../types/studio';
import {
  createInitialSimulatorState,
  getActiveSimUser,
  processSimulatedCallback,
  processSimulatedInput,
} from './botSimulator';

test('enforces free daily quota and unlocks unlimited BYOK via /setkey with message deletion', () => {
  const config = { ...DEFAULT_PROJECT_CONFIG, freeDailyLimit: 4 };
  let state = createInitialSimulatorState(config);
  // Initial user starts with dailyCount = 3, limit = 4
  state = processSimulatedInput(state, 'سلام تست سهمیه', config);
  assert.equal(getActiveSimUser(state).dailyCount, 4);

  // Next message hits limit
  state = processSimulatedInput(state, 'پیام پنجم', config);
  const limitReply = state.messages[state.messages.length - 1];
  assert.ok(limitReply.text.includes('سهمیه رایگان امروز شما'));

  // Register BYOK key -> deletes message & unlocks unlimited
  state = processSimulatedInput(state, '/setkey sk-or-v1-test1234567890abcd', config);
  const deletedUserMsg = state.messages[state.messages.length - 2];
  assert.equal(deletedUserMsg.deleted, true);
  assert.equal(getActiveSimUser(state).hasCustomKey, true);
  assert.equal(getActiveSimUser(state).maskedKey, 'sk-or-v1...abcd');

  // BYOK user can now select models
  state = processSimulatedInput(state, '/model anthropic/claude-3.7-sonnet', config);
  assert.equal(getActiveSimUser(state).selectedModel, 'anthropic/claude-3.7-sonnet');
});

test('Phase 2 create_web_app saves interactive HTML app and Phase 4 memories survive /clear', () => {
  let state = createInitialSimulatorState(DEFAULT_PROJECT_CONFIG);
  const initialAppCount = state.apps.length;

  state = processSimulatedInput(state, 'یک بازی دوز بساز', DEFAULT_PROJECT_CONFIG);
  assert.equal(state.apps.length, initialAppCount + 1);
  assert.ok(state.apps[0].html.includes('<!doctype html>'));

  // Save a long-term memory
  state = processSimulatedInput(state, 'یادت باشه من قهوه اسپرسو دوست دارم', DEFAULT_PROJECT_CONFIG);
  assert.ok(state.memories.some((m) => m.content.includes('اسپرسو')));

  // /clear resets conversation window but keeps long-term memory
  state = processSimulatedInput(state, '/clear', DEFAULT_PROJECT_CONFIG);
  assert.equal(state.conversationMemoryCount, 0);
  assert.ok(state.memories.some((m) => m.content.includes('اسپرسو')));

  // Deleting an app via callback removes it
  const appIdToDelete = state.apps[0].id;
  state = processSimulatedCallback(state, `delapp:${appIdToDelete}`, DEFAULT_PROJECT_CONFIG);
  assert.ok(!state.apps.some((a) => a.id === appIdToDelete));
});
