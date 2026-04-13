import { RoleDefinition } from '../types/game';

export const ROLE_LIBRARY: Omit<RoleDefinition, 'id'>[] = [
  {
    key: 'echo_analyst',
    name: 'Echo Analyst',
    team: 'investigators',
    abilityDescription: 'Replay one message from yesterday anonymously into today.',
    targetRule: 'message',
  },
  {
    key: 'pattern_diver',
    name: 'Pattern Diver',
    team: 'investigators',
    abilityDescription: 'Receives a private clue about who drove discussion volume yesterday.',
    targetRule: 'none',
  },
  {
    key: 'signal_guard',
    name: 'Signal Guard',
    team: 'investigators',
    abilityDescription: 'Protect one player from the first elimination attempt each day.',
    targetRule: 'player',
  },
  {
    key: 'silencer',
    name: 'Silencer',
    team: 'eliminators',
    abilityDescription: 'Hide one player’s public messages from most of the lobby for a day.',
    targetRule: 'player',
  },
  {
    key: 'mimic',
    name: 'Mimic',
    team: 'eliminators',
    abilityDescription: 'Your next public message appears as another player.',
    targetRule: 'player',
  },
  {
    key: 'tracebreaker',
    name: 'Tracebreaker',
    team: 'eliminators',
    abilityDescription: 'Nominate a target for team elimination resolution.',
    targetRule: 'player',
  },
  {
    key: 'time_leaker',
    name: 'Time Leaker',
    team: 'chaos',
    abilityDescription: 'Leak a partial vote trend before results are finalized.',
    targetRule: 'none',
  },
];

export const roleAbilityPlaceholderByKey: Record<string, string> = {
  echo_analyst: 'Paste or reference yesterday message ID in note field to replay.',
  pattern_diver: 'No target required. Submit to receive metadata clue.',
  signal_guard: 'Pick a player to guard this day.',
  silencer: 'Pick a player whose public messages are obfuscated for most players.',
  mimic: 'Pick a player to impersonate on your next public message.',
  tracebreaker: 'Pick your preferred elimination target for bad-team resolution.',
  time_leaker: 'No target required. Partial tally leak will broadcast in voting phase.',
};
