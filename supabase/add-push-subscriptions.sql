-- Push notification subscriptions
-- Run in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL DEFAULT '',
  auth text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subs_school ON push_subscriptions(school_id);

-- RLS
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can manage their own subscription
CREATE POLICY push_subs_own_select ON push_subscriptions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY push_subs_own_insert ON push_subscriptions FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY push_subs_own_update ON push_subscriptions FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY push_subs_own_delete ON push_subscriptions FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- System engineer can read all (for sending bulk notifications)
CREATE POLICY push_subs_se_select ON push_subscriptions FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Admin can read subscriptions for their school
CREATE POLICY push_subs_admin_select ON push_subscriptions FOR SELECT TO authenticated
  USING (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );
