// ─── Auth ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  /** Só preenchido para o usuário logado (vem da sessão de auth). */
  email?: string;
  full_name: string | null;
  /** Aparece só no chat dos clubes; não substitui o nome. */
  nickname?: string | null;
  avatar_url: string | null;
  background_url?: string | null;
  bio?: string | null;
  favorite_genres?: string[] | null;
  club_interests?: ClubInterest[] | null;
  created_at: string;
}

export type ClubInterest = 'Games' | 'Livros' | 'Filmes';
export const CLUB_INTERESTS: ClubInterest[] = ['Games', 'Livros', 'Filmes'];

// ─── Clubs ───────────────────────────────────────────────────────────────────

export type ClubRole = 'admin' | 'member';

export interface Club {
  id: string;
  name: string;
  description: string | null;
  type: string; // free-form: "Livro", "Filme", "Corrida", etc.
  cover_url: string | null;
  color: string; // accent color hex for the club
  invite_code: string;
  created_by: string;
  created_at: string;
  pinned_message_id?: string | null;
  /** Funcionalidades ligadas/desligadas (null = padrão do tipo). */
  features?: Partial<Record<'chat' | 'events' | 'cycles' | 'agenda' | 'polls' | 'notes', boolean>> | null;
}

export interface ClubMember {
  club_id: string;
  user_id: string;
  role: ClubRole;
  joined_at: string;
  user?: User;
}

export interface ClubWithMeta extends Club {
  member_count: number;
  my_role: ClubRole;
  current_material?: string | null; // current book/movie/theme
}

// ─── Events ──────────────────────────────────────────────────────────────────

export type RsvpStatus = 'going' | 'not_going' | 'maybe';

export interface ClubEvent {
  id: string;
  club_id: string;
  title: string;
  description: string | null;
  date: string; // ISO
  location: string | null;
  created_by: string;
  created_at: string;
  host_id?: string | null;
  cycle_id?: string | null;
  club?: Pick<Club, 'id' | 'name' | 'color'>;
}

export interface Rsvp {
  event_id: string;
  user_id: string;
  status: RsvpStatus;
}

export interface EventWithRsvp extends ClubEvent {
  rsvps: Rsvp[];
  my_rsvp: RsvpStatus | null;
  going_count: number;
}

// ─── Notes ───────────────────────────────────────────────────────────────────

export interface Sticky {
  id: string;
  text: string;
  color: string; // hex
}

export interface Note {
  id: string;
  club_id: string | null;
  user_id: string;
  title: string | null;
  content: string; // JSON string from Tiptap
  pinned?: boolean;
  stickies?: Sticky[];
  /** Visível aos membros do clube. */
  shared?: boolean;
  cycle_id?: string | null;
  club?: { id: string; name: string; color: string | null } | null;
  updated_at: string;
  created_at: string;
}

// ─── Polls ───────────────────────────────────────────────────────────────────

export interface PollOption {
  id: string;
  text: string;
}

export interface Poll {
  id: string;
  club_id: string;
  question: string;
  options: PollOption[];
  closes_at: string | null;
  created_by: string;
  created_at: string;
  is_closed: boolean;
}

export interface PollVote {
  poll_id: string;
  user_id: string;
  option_id: string;
}

export interface PollWithResults extends Poll {
  votes: PollVote[];
  my_vote: string | null;
  results: { option_id: string; count: number }[];
}

// ─── Messages / Chat ────────────────────────────────────────────────────────

export type MessageKind = 'text' | 'event' | 'poll';

export interface MessageReaction {
  message_id: string;
  user_id: string;
  emoji: string;
}

export interface ClubMessage {
  id: string;
  club_id: string;
  user_id: string;
  content: string;
  created_at: string;
  reply_to?: string | null;
  image_url?: string | null;
  kind?: MessageKind;
  ref_id?: string | null;
  user?: {
    id: string;
    full_name: string | null;
    nickname?: string | null;
    avatar_url: string | null;
  };
  /** Só no cliente: estado do envio otimista. */
  _status?: 'sending' | 'failed';
}

// ─── Ciclos, progresso, sugestões, pauta, ata ───────────────────────────────

export type CycleKind = 'book' | 'film' | 'other';
export type CycleStatus = 'planned' | 'current' | 'done';

export interface ClubCycle {
  id: string;
  club_id: string;
  title: string;
  creator: string | null;
  kind: CycleKind;
  status: CycleStatus;
  total_units: number | null;
  unit_label: string;
  picked_by: string | null;
  started_at: string;
  finished_at: string | null;
  created_at: string;
}

export interface CycleProgress {
  cycle_id: string;
  user_id: string;
  current: number;
  updated_at: string;
}

export interface WorkSuggestion {
  id: string;
  club_id: string;
  title: string;
  creator: string | null;
  note: string | null;
  suggested_by: string | null;
  status: 'open' | 'chosen' | 'dismissed';
  created_at: string;
}

export interface AgendaItem {
  id: string;
  event_id: string;
  club_id: string;
  text: string;
  suggested_by: string | null;
  approved: boolean;
  position: number;
  created_at: string;
}

export interface EventMinutes {
  event_id: string;
  club_id: string;
  content: string;
  updated_by: string | null;
  updated_at: string;
}

// ─── Navigation ──────────────────────────────────────────────────────────────

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type MainTabParamList = {
  Clubs: undefined;
  Agenda: undefined;
  Notifications: undefined;
  Profile: undefined;
};

export type ProfileStackParamList = {
  ProfileHome: undefined;
  EditProfile: undefined;
  Settings: undefined;
  /** clubId opcional: abre já filtrado por um clube. */
  NotesList: { clubId?: string } | undefined;
  NoteEditor: { noteId?: string; clubId?: string | null; cycleId?: string | null };
};

export type ClubsStackParamList = {
  ClubList: undefined;
  ClubHub: { clubId: string };
  CreateClub: undefined;
  JoinClub: { code?: string } | undefined;
  EditClub: { clubId: string };
  ClubMembers: { clubId: string };
  MemberProfile: { clubId: string; userId: string };
  ClubChat: { clubId: string };
  EventDetail: { eventId: string; clubId: string };
  CreateEvent: { clubId: string };
  /** Ciclos de leitura/filme: histórico, atual, sugestões. */
  ClubCycles: { clubId: string };
  CycleDetail: { cycleId: string; clubId: string };
  /** Sugestões de obras com votos. */
  Suggestions: { clubId: string };
  /** Pauta do encontro (perguntas, sugestões). */
  EventAgenda: { eventId: string; clubId: string };
  /** Ata do encontro, gerada a partir das notas. */
  EventMinutes: { eventId: string; clubId: string };
  /** Convite por link e QR. */
  InviteShare: { clubId: string };
  ClubEventsList: { clubId: string };
  PollsList: { clubId: string };
  PollDetail: { pollId: string; clubId: string };
  CreatePoll: { clubId: string };
};

export type AgendaStackParamList = {
  AgendaList: undefined;
  EventDetail: { eventId: string; clubId: string };
  EventAgenda: { eventId: string; clubId: string };
  EventMinutes: { eventId: string; clubId: string };
  MemberProfile: { clubId: string; userId: string };
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};
