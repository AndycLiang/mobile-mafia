import { RealtimePostgresInsertPayload } from '@supabase/supabase-js';
import { GameMessage, MessageVisibility } from '../types/game';
import { supabase } from './supabase';

const mapMessage = (row: any): GameMessage => ({
  id: row.id,
  gameId: row.game_id,
  cycleDay: row.cycle_day,
  senderId: row.sender_id ?? null,
  displaySenderId: row.display_sender_id ?? null,
  senderName: row.sender?.username,
  displaySenderName: row.display_sender?.username,
  targetUserId: row.target_user_id ?? null,
  visibility: row.visibility,
  content: row.content,
  isAnonymous: row.is_anonymous,
  metadata: row.metadata ?? null,
  createdAt: row.created_at,
});

export const chatService = {
  async sendMessage(input: {
    gameId: string;
    cycleDay: number;
    senderId?: string | null;
    displaySenderId?: string | null;
    targetUserId?: string | null;
    visibility?: MessageVisibility;
    content: string;
    isAnonymous?: boolean;
    metadata?: Record<string, unknown>;
  }): Promise<GameMessage> {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        game_id: input.gameId,
        cycle_day: input.cycleDay,
        sender_id: input.senderId ?? null,
        display_sender_id: input.displaySenderId ?? null,
        target_user_id: input.targetUserId ?? null,
        visibility: input.visibility ?? 'public',
        content: input.content,
        is_anonymous: input.isAnonymous ?? false,
        metadata: input.metadata ?? {},
      })
      .select(
        '*, sender:profiles!messages_sender_id_fkey(id,username), display_sender:profiles!messages_display_sender_id_fkey(id,username)',
      )
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Unable to send message.');
    }
    return mapMessage(data);
  },

  subscribeToMessages(
    gameId: string,
    onInsert: (payload: RealtimePostgresInsertPayload<any>) => void,
  ): ReturnType<typeof supabase.channel> {
    return supabase
      .channel(`messages-${gameId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `game_id=eq.${gameId}`,
        },
        onInsert,
      )
      .subscribe();
  },

  async consumeEffect(effectId: string): Promise<void> {
    const { error } = await supabase.from('message_effects').update({ is_consumed: true }).eq('id', effectId);
    if (error) {
      throw new Error(error.message);
    }
  },
};
