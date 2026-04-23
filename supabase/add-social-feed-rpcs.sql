-- ============================================================
-- FIX: Social Feed writes via SECURITY DEFINER RPCs
-- These functions bypass RLS entirely and do their own auth
-- checks internally. This solves the 403 INSERT issue.
-- Run in Supabase SQL Editor.
-- ============================================================

-- ── 1. Create post ──

CREATE OR REPLACE FUNCTION public.create_social_post(
  p_school_id uuid,
  p_content text,
  p_post_type text DEFAULT 'text',
  p_voice_url text DEFAULT NULL,
  p_voice_duration numeric DEFAULT NULL,
  p_image_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_profile RECORD;
  v_result jsonb;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, name, email, school_id INTO v_profile
  FROM profiles WHERE id = v_uid;

  IF v_profile.role IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  -- Authorization: same school OR system_engineer
  IF v_profile.role != 'system_engineer' AND v_profile.school_id != p_school_id THEN
    RAISE EXCEPTION 'Not authorized for this school';
  END IF;

  INSERT INTO social_posts (
    school_id, author_id, author_name, author_role,
    content, post_type, voice_url, voice_duration, image_url
  ) VALUES (
    p_school_id, v_uid,
    COALESCE(v_profile.name, v_profile.email, 'Unknown'),
    v_profile.role,
    p_content, p_post_type, p_voice_url, p_voice_duration, p_image_url
  )
  RETURNING to_jsonb(social_posts.*) INTO v_result;

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.create_social_post OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.create_social_post TO authenticated;

-- ── 2. Create comment ──

CREATE OR REPLACE FUNCTION public.create_social_comment(
  p_post_id uuid,
  p_school_id uuid,
  p_content text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_profile RECORD;
  v_result jsonb;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, name, email, school_id INTO v_profile
  FROM profiles WHERE id = v_uid;

  IF v_profile.role IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_profile.role != 'system_engineer' AND v_profile.school_id != p_school_id THEN
    RAISE EXCEPTION 'Not authorized for this school';
  END IF;

  INSERT INTO social_comments (
    post_id, school_id, author_id, author_name, author_role, content
  ) VALUES (
    p_post_id, p_school_id, v_uid,
    COALESCE(v_profile.name, v_profile.email, 'Unknown'),
    v_profile.role,
    p_content
  )
  RETURNING to_jsonb(social_comments.*) INTO v_result;

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.create_social_comment OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.create_social_comment TO authenticated;

-- ── 3. Toggle reaction ──

CREATE OR REPLACE FUNCTION public.toggle_social_reaction(
  p_post_id uuid,
  p_school_id uuid,
  p_emoji text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_profile RECORD;
  v_existing uuid;
  v_action text;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, school_id INTO v_profile
  FROM profiles WHERE id = v_uid;

  IF v_profile.role IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_profile.role != 'system_engineer' AND v_profile.school_id != p_school_id THEN
    RAISE EXCEPTION 'Not authorized for this school';
  END IF;

  -- Remove any existing reaction from this user on this post
  DELETE FROM social_reactions
  WHERE post_id = p_post_id AND user_id = v_uid;

  -- If emoji provided, insert new reaction
  IF p_emoji IS NOT NULL AND p_emoji != '' THEN
    -- Check if they had this exact emoji (toggle off)
    SELECT id INTO v_existing FROM social_reactions
    WHERE post_id = p_post_id AND user_id = v_uid AND emoji = p_emoji;

    IF v_existing IS NULL THEN
      INSERT INTO social_reactions (school_id, user_id, post_id, emoji)
      VALUES (p_school_id, v_uid, p_post_id, p_emoji);
      v_action := 'added';
    ELSE
      v_action := 'removed';
    END IF;
  ELSE
    v_action := 'removed';
  END IF;

  -- Return all reactions for this post
  RETURN jsonb_build_object(
    'action', v_action,
    'reactions', COALESCE(
      (SELECT jsonb_agg(to_jsonb(r.*)) FROM social_reactions r WHERE r.post_id = p_post_id),
      '[]'::jsonb
    )
  );
END;
$$;

ALTER FUNCTION public.toggle_social_reaction OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.toggle_social_reaction TO authenticated;

-- ── 4. Delete post (author or admin/system_engineer) ──

CREATE OR REPLACE FUNCTION public.delete_social_post(p_post_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_role text;
  v_post RECORD;
BEGIN
  v_uid := auth.uid();
  SELECT role, school_id INTO v_role FROM profiles WHERE id = v_uid;

  SELECT author_id, school_id INTO v_post FROM social_posts WHERE id = p_post_id;

  IF v_post.author_id IS NULL THEN
    RAISE EXCEPTION 'Post not found';
  END IF;

  IF v_post.author_id != v_uid
     AND v_role != 'system_engineer'
     AND NOT (v_role = 'admin' AND v_post.school_id = (SELECT school_id FROM profiles WHERE id = v_uid))
  THEN
    RAISE EXCEPTION 'Not authorized to delete this post';
  END IF;

  DELETE FROM social_posts WHERE id = p_post_id;
END;
$$;

ALTER FUNCTION public.delete_social_post OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.delete_social_post TO authenticated;

-- ── 5. Update post ──

CREATE OR REPLACE FUNCTION public.update_social_post(
  p_post_id uuid,
  p_content text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_role text;
  v_post RECORD;
  v_result jsonb;
BEGIN
  v_uid := auth.uid();
  SELECT role FROM profiles WHERE id = v_uid INTO v_role;

  SELECT author_id, school_id INTO v_post FROM social_posts WHERE id = p_post_id;

  IF v_post.author_id IS NULL THEN
    RAISE EXCEPTION 'Post not found';
  END IF;

  IF v_post.author_id != v_uid
     AND v_role != 'system_engineer'
     AND NOT (v_role = 'admin' AND v_post.school_id = (SELECT school_id FROM profiles WHERE id = v_uid))
  THEN
    RAISE EXCEPTION 'Not authorized to edit this post';
  END IF;

  UPDATE social_posts SET content = p_content WHERE id = p_post_id
  RETURNING to_jsonb(social_posts.*) INTO v_result;

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.update_social_post OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.update_social_post TO authenticated;

-- ── 6. Send direct message ──

CREATE OR REPLACE FUNCTION public.send_direct_message(
  p_recipient_id uuid,
  p_content text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_profile RECORD;
  v_result jsonb;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, name, email, school_id INTO v_profile
  FROM profiles WHERE id = v_uid;

  IF v_profile.role IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  INSERT INTO messages (
    sender_id, sender_name, sender_role,
    recipient_id, content, school_id
  ) VALUES (
    v_uid,
    COALESCE(v_profile.name, v_profile.email, 'Unknown'),
    v_profile.role,
    p_recipient_id,
    p_content,
    v_profile.school_id
  )
  RETURNING to_jsonb(messages.*) INTO v_result;

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.send_direct_message OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.send_direct_message TO authenticated;

-- ── Verify ──
SELECT proname, prosecdef AS security_definer,
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner
FROM pg_proc p
WHERE proname IN (
  'create_social_post', 'create_social_comment',
  'toggle_social_reaction', 'delete_social_post', 'update_social_post',
  'send_direct_message'
)
AND pronamespace = 'public'::regnamespace;
