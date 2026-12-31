-- More ball colors for the 2027 promises (owner, 31 Dec 2026). Widens the check from 128; the same list as BALLS in app/lib/promises.mjs.
ALTER TABLE promises DROP CONSTRAINT IF EXISTS promises_ball_check;
ALTER TABLE promises ADD CONSTRAINT promises_ball_check
  CHECK (ball IN ('gold', 'orange', 'red', 'pink', 'purple', 'blue', 'green', 'lime', 'cream', 'black'));
