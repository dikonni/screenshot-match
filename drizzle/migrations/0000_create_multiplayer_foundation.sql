CREATE TYPE public.app_role AS ENUM ('teacher', 'student');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  group_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.subjects (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.subjects TO authenticated;
GRANT ALL ON public.subjects TO service_role;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users read subjects" ON public.subjects FOR SELECT TO authenticated USING (true);

CREATE TABLE public.game_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL UNIQUE CHECK (room_code ~ '^[A-Z0-9]{6}$'),
  host_id uuid NOT NULL,
  subject_id text NOT NULL REFERENCES public.subjects(id),
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'finished')),
  max_players integer NOT NULL DEFAULT 30 CHECK (max_players BETWEEN 2 AND 100),
  current_level integer NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 5),
  current_question integer NOT NULL DEFAULT 0 CHECK (current_question BETWEEN 0 AND 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);
GRANT SELECT ON public.game_rooms TO authenticated;
GRANT ALL ON public.game_rooms TO service_role;
ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.room_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  group_name text NOT NULL,
  total_score integer NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  correct_answers integer NOT NULL DEFAULT 0 CHECK (correct_answers >= 0),
  status text NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'ready', 'removed', 'eliminated')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id)
);
GRANT SELECT ON public.room_participants TO authenticated;
GRANT ALL ON public.room_participants TO service_role;
ALTER TABLE public.room_participants ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id text NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  level integer NOT NULL CHECK (level BETWEEN 1 AND 5),
  question_order integer NOT NULL CHECK (question_order BETWEEN 0 AND 2),
  question_text text NOT NULL,
  question_type text NOT NULL DEFAULT 'multiple_choice' CHECK (question_type IN ('multiple_choice')),
  points integer NOT NULL CHECK (points IN (5, 10)),
  explanation text NOT NULL DEFAULT '',
  time_limit integer NOT NULL DEFAULT 300 CHECK (time_limit BETWEEN 10 AND 900),
  UNIQUE (subject_id, level, question_order)
);
GRANT ALL ON public.questions TO service_role;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.question_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  option_text text NOT NULL,
  option_order integer NOT NULL CHECK (option_order BETWEEN 0 AND 3),
  UNIQUE (question_id, option_order)
);
GRANT ALL ON public.question_options TO service_role;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.question_answer_keys (
  question_id uuid PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  correct_option_id uuid NOT NULL REFERENCES public.question_options(id) ON DELETE CASCADE
);
GRANT ALL ON public.question_answer_keys TO service_role;
ALTER TABLE public.question_answer_keys ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.game_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL UNIQUE REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  question_started_at timestamptz NOT NULL DEFAULT now(),
  level_started_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_sessions TO authenticated;
GRANT ALL ON public.game_sessions TO service_role;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  selected_option_id uuid NOT NULL REFERENCES public.question_options(id),
  is_correct boolean NOT NULL,
  points_awarded integer NOT NULL CHECK (points_awarded >= 0),
  response_time integer NOT NULL CHECK (response_time >= 0),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, question_id, user_id)
);
GRANT ALL ON public.answers TO service_role;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  room_id uuid REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

CREATE INDEX game_rooms_host_idx ON public.game_rooms(host_id);
CREATE INDEX room_participants_room_idx ON public.room_participants(room_id);
CREATE INDEX room_participants_user_idx ON public.room_participants(user_id);
CREATE INDEX questions_lookup_idx ON public.questions(subject_id, level, question_order);
CREATE INDEX answers_room_question_idx ON public.answers(room_id, question_id);
CREATE INDEX answers_user_idx ON public.answers(user_id);
CREATE INDEX achievements_user_idx ON public.achievements(user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_room_host(_room_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.game_rooms WHERE id = _room_id AND host_id = _user_id);
$$;
REVOKE ALL ON FUNCTION public.is_room_host(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_room_host(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_room_participant(_room_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.room_participants
    WHERE room_id = _room_id AND user_id = _user_id AND status <> 'removed'
  );
$$;
REVOKE ALL ON FUNCTION public.is_room_participant(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_room_participant(uuid, uuid) TO authenticated;

CREATE POLICY "Hosts and participants read rooms" ON public.game_rooms FOR SELECT TO authenticated
  USING (host_id = auth.uid() OR public.is_room_participant(id, auth.uid()));
CREATE POLICY "Room members read participants" ON public.room_participants FOR SELECT TO authenticated
  USING (public.is_room_host(room_id, auth.uid()) OR public.is_room_participant(room_id, auth.uid()));
CREATE POLICY "Room members read sessions" ON public.game_sessions FOR SELECT TO authenticated
  USING (public.is_room_host(room_id, auth.uid()) OR public.is_room_participant(room_id, auth.uid()));
CREATE POLICY "Users read own achievements" ON public.achievements FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR (room_id IS NOT NULL AND public.is_room_host(room_id, auth.uid())));

CREATE OR REPLACE FUNCTION public.handle_new_qadam_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, group_name)
  VALUES (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'QADAM ойыншысы'), 80),
    left(coalesce(new.raw_user_meta_data ->> 'group_name', ''), 30)
  ) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (new.id, 'student') ON CONFLICT DO NOTHING;
  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_qadam_user() FROM PUBLIC;
CREATE TRIGGER on_qadam_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_qadam_user();

ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.room_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_sessions;