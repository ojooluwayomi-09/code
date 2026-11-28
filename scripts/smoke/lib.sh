# Shared helpers for the smoke tests. Source it: `. "$(dirname "$0")/lib.sh"`
# Needs: the web app on R2T_WEB_URL (default http://localhost:3000), Mailpit on R2T_MAILPIT_URL (default :8035),
# and an API using the console SMS adapter (codes are read from GET /api/v1/dev/sms/latest).
# notifications.sh also needs R2T_API_LOG (the API's output) to read SMS alert texts.
S=$(mktemp -d); W=${R2T_WEB_URL:-http://localhost:3000}; API=$W/api/v1
LOG=${R2T_API_LOG:-}   # only notifications.sh needs it (to read SMS texts)
MAILPIT=${R2T_MAILPIT_URL:-http://localhost:8035}
N=$((RANDOM % 9000 + 1000))   # makes phone numbers and names unique per run
pass=0; fail=0
ok(){ echo "  ✓ $1"; pass=$((pass+1)); }
bad(){ echo "  ✗ $1 — $2"; fail=$((fail+1)); }
check(){ if [ "$2" = "$3" ]; then ok "$1"; else bad "$1" "expected $3, got $2"; fi; }
J(){ python3 -c "import sys,json; d=json.load(sys.stdin); print(eval(sys.argv[1]))" "$1"; }
# call METHOD PATH COOKIEJAR [JSON]  → body in $B, HTTP status in $C
call(){ local m=$1 p=$2 jar=$3 d=$4
  if [ -n "$d" ]; then R=$(curl -s -w '\n%{http_code}' -X $m "$API$p" -b $jar -c $jar -H 'content-type: application/json' -H 'x-r2t-csrf: 1' --data "$d")
  else R=$(curl -s -w '\n%{http_code}' -X $m "$API$p" -b $jar -c $jar -H 'x-r2t-csrf: 1'); fi
  B=$(echo "$R" | sed '$d'); C=$(echo "$R" | tail -1); }
# A ready-to-use test account, the way a real user gets one (decision 17):
#   sign up with email + password → confirm the email (link from Mailpit) → verify the phone (code from the
#   development SMS endpoint) → choose a role. Same phone again = same account (signs in instead).
# Sign-up and phone codes are limited to 5 per minute per address, so scripts pause between batches.
SIGNINS=0
email_for(){ echo "u$1@test.example"; }
signin(){ local phone=$1 jar=$2 roles=$3 email; email=$(email_for "$1"); rm -f $jar
  if [ $SIGNINS -gt 0 ] && [ $((SIGNINS % 5)) -eq 0 ]; then echo "  (waiting 61s: sign-ups and phone codes are limited to 5 per minute)"; sleep 61; fi
  SIGNINS=$((SIGNINS+1))
  local creds="{\"email\":\"$email\",\"password\":\"Passw0rd-$phone\"}"
  call POST /auth/signup $jar "{\"email\":\"$email\",\"password\":\"Passw0rd-$phone\",\"acceptTerms\":true}"
  [ "$C" = 409 ] && call POST /auth/login $jar "$creds"
  check "sign-in $phone" $C 200
  call GET /auth/me $jar
  if [ "$(echo "$B" | J 'd["emailVerified"]')" != True ]; then
    local id token
    id=$(curl -s "$MAILPIT/api/v1/search?query=to%3A$email%20subject%3AConfirm" | J 'd["messages"][0]["ID"]')
    token=$(curl -s "$MAILPIT/api/v1/message/$id" | J 'd["Text"]' | grep -oE 'token=[A-Za-z0-9_-]+' | head -1 | cut -d= -f2)
    call POST /auth/email/verify $jar "{\"token\":\"$token\"}"
  fi
  call GET /auth/me $jar
  if [ "$(echo "$B" | J 'd["phoneVerified"]')" != True ]; then
    call POST /auth/phone/start $jar "{\"phone\":\"$phone\"}"
    local code; code=$(curl -s "$API/dev/sms/latest?phone=$phone" | J 'd["code"]')
    call POST /auth/phone/confirm $jar "{\"phone\":\"$phone\",\"code\":\"$code\"}"
  fi
  call POST /auth/roles $jar "{\"roles\":[\"$roles\"]}"; }
# page JAR PATH → HTML with React's <!-- --> text markers removed
page(){ curl -s -b "$1" "$W$2" | sed 's/<!-- -->//g'; }
status_of(){ curl -s -o /dev/null -w '%{http_code}' ${2:+-b $2} "$W$1"; }
summary(){ echo; echo "PASSED $pass  FAILED $fail"; [ $fail -eq 0 ]; }
