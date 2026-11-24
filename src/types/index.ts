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

export interface ClubMessage {
  id: string;
  club_id: string;
  user_id: string;
  content: string;
  created_at: string;
  user?: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  };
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
  NoteEditor: { noteId?: string; clubId?: string | null };
};

export type ClubsStackParamList = {
  ClubList: undefined;
  ClubHub: { clubId: string };
  CreateClub: undefined;
  JoinClub: undefined;
  EditClub: { clubId: string };
  ClubMembers: { clubId: string };
  MemberProfile: { clubId: string; userId: string };
  ClubChat: { clubId: string };
  EventDetail: { eventId: string; clubId: string };
  CreateEvent: { clubId: string };
  ClubEventsList: { clubId: string };
  PollsList: { clubId: string };
  PollDetail: { pollId: string; clubId: string };
  CreatePoll: { clubId: string };
};

export type AgendaStackParamList = {
  AgendaList: undefined;
  EventDetail: { eventId: string; clubId: string };
  MemberProfile: { clubId: string; userId: string };
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};
